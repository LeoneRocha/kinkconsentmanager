import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  faCircleCheck,
  faCircleExclamation,
  faClock,
  faPaperPlane,
  faShieldHalved,
  faTriangleExclamation,
  faUser,
  faWifi,
} from '@fortawesome/free-solid-svg-icons';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AuthService,
  I18nService,
  NetworkStatusService,
  ThemeService,
} from '../../../../core/services';
import { AppIconComponent } from '../../../../shared/components/app-icon';
import {
  ContactCategorySelectComponent,
  type ContactSupportCategory,
} from '../../../../shared/components/contact-category-select';
import {
  RichTextEditorComponent,
  countDescriptionLength,
  resolveMarkdownForSubmit,
  type RichTextAttachedImage,
  type RichTextImageOptions,
  type RichTextImageRejection,
} from '../../../../shared/components/rich-text-editor';
import { SchemaTranslatePipe } from '../../../../shared/pipes/schema-translate.pipe';
import { ChallengeStatusComponent } from '../../components/challenge-status';
import type { HasUnsavedContactDraft } from '../../guards/contact-unsaved.guard';
import { CONTACT_CHALLENGE_PROVIDER } from '../../models/contact-challenge.models';
import {
  CONTACT_ERROR_CODES,
  ContactApiError,
  type ContactSubmissionPayload,
} from '../../models/contact-submission.models';
import { ContactApiService } from '../../services/contact-api.service';
import { ContactChallengeFacade } from '../../services/contact-challenge.facade';

export type ContactPageStatus = 'editing' | 'submitting' | 'success' | 'blocked' | 'failed';

const SUBJECT_MIN_LENGTH = 5;
const SUBJECT_MAX_LENGTH = 150;
const IDENTITY_MAX_LENGTH = 120;
const EMAIL_MAX_LENGTH = 254;
const DESCRIPTION_MIN_LENGTH = 20;
const DESCRIPTION_MAX_LENGTH = 10000;

type ContactFieldName =
  'category' | 'subject' | 'senderIdentity' | 'replyEmail' | 'descriptionMarkdown';

// `errors[].name` da API (em minúsculas) para o controle. O honeypot fica fora de propósito.
const API_FIELD_CONTROLS = new Map<string, ContactFieldName>([
  ['category', 'category'],
  ['subject', 'subject'],
  ['senderidentity', 'senderIdentity'],
  ['replyemail', 'replyEmail'],
  ['descriptionmarkdown', 'descriptionMarkdown'],
]);

function singleLineValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (typeof raw !== 'string') {
      return null;
    }
    return /[\r\n]/.test(raw) ? { singleLine: true } : null;
  };
}

function trimmedLengthValidator(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (typeof raw !== 'string') {
      return null;
    }
    const len = raw.trim().length;
    if (len === 0) {
      return null;
    }
    if (len < min) {
      return { trimmedMinLength: { requiredLength: min, actualLength: len } };
    }
    if (len > max) {
      return { trimmedMaxLength: { requiredLength: max, actualLength: len } };
    }
    return null;
  };
}

// Mesma contagem da API, sobre o texto que será enviado.
function descriptionLengthValidator(toSubmittedText: (raw: string) => string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (typeof raw !== 'string' || raw.length === 0) {
      return null;
    }
    const len = countDescriptionLength(toSubmittedText(raw));
    if (len < DESCRIPTION_MIN_LENGTH) {
      return { trimmedMinLength: { requiredLength: DESCRIPTION_MIN_LENGTH, actualLength: len } };
    }
    if (len > DESCRIPTION_MAX_LENGTH) {
      return { trimmedMaxLength: { requiredLength: DESCRIPTION_MAX_LENGTH, actualLength: len } };
    }
    return null;
  };
}

function optionalEmailValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      return null;
    }
    return Validators.email({ value: raw.trim() } as AbstractControl);
  };
}

// Erros que a pessoa não consegue corrigir sozinha: o aviso oferece o e-mail de suporte.
const SUPPORT_EMAIL_ERROR_KEYS: ReadonlySet<string> = new Set([
  'contactErrorUnavailable',
  'contactErrorUnconfirmed',
  'contactErrorGeneric',
  'contactErrorChallengeInvalid',
]);

// A partir de um minuto a espera é dita em minutos, arredondados para cima.
function toWaitLabel(seconds: number): { key: string; count: number } {
  if (seconds < 60) {
    return { key: seconds === 1 ? 'contactWaitSecond' : 'contactWaitSeconds', count: seconds };
  }
  const minutes = Math.ceil(seconds / 60);
  return { key: minutes === 1 ? 'contactWaitMinute' : 'contactWaitMinutes', count: minutes };
}

/**
 * Página pública do Formulário de Contato (`/contact` e alias `/contato`).
 * Smart component que orquestra validação, PoW, imagens locais, envio e estados de retorno.
 */
@Component({
  selector: 'app-contact-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AppIconComponent,
    ContactCategorySelectComponent,
    RichTextEditorComponent,
    ChallengeStatusComponent,
    SchemaTranslatePipe,
  ],
  templateUrl: './contact-page.component.html',
  styleUrl: './contact-page.component.scss',
  // Na página, e não na rota: o injector de rota não é destruído ao navegar.
  providers: [
    ContactChallengeFacade,
    {
      provide: CONTACT_CHALLENGE_PROVIDER,
      useFactory: () => {
        const api = inject(ContactApiService);
        return () => api.getChallenge();
      },
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:dragover)': 'preventFileNavigation($event)',
    '(window:drop)': 'preventFileNavigation($event)',
  },
})
export class ContactPageComponent implements HasUnsavedContactDraft {
  private readonly fb = inject(FormBuilder);
  private readonly contactApi = inject(ContactApiService);
  private readonly challengeFacade = inject(ContactChallengeFacade);
  private readonly authService = inject(AuthService);
  private readonly themeService = inject(ThemeService);
  private readonly networkStatus = inject(NetworkStatusService);
  private readonly i18n = inject(I18nService);
  private readonly uiBehavior = inject(UI_BEHAVIOR_CONFIG);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  private readonly successHeadingRef = viewChild<ElementRef<HTMLElement>>('successHeading');
  private readonly errorSummaryRef = viewChild<ElementRef<HTMLElement>>('errorSummary');
  private readonly subjectInputRef = viewChild<ElementRef<HTMLInputElement>>('subjectInput');
  private readonly emailInputRef = viewChild<ElementRef<HTMLInputElement>>('replyEmailInput');
  private readonly identityInputRef = viewChild<ElementRef<HTMLInputElement>>('identityInput');

  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;
  protected readonly supportEmail = environment.supportEmail;
  protected readonly supportMailto = `mailto:${environment.supportEmail}`;
  protected readonly descriptionMaxLength = DESCRIPTION_MAX_LENGTH;

  protected readonly icons = {
    success: faCircleCheck,
    warning: faTriangleExclamation,
    error: faCircleExclamation,
    privacy: faShieldHalved,
    user: faUser,
    send: faPaperPlane,
    offline: faWifi,
    clock: faClock,
  } as const;

  readonly attachedImages = signal<readonly RichTextAttachedImage[]>([]);

  readonly form = this.fb.group({
    category: this.fb.control<ContactSupportCategory | null>(null, {
      validators: [Validators.required],
    }),
    subject: this.fb.nonNullable.control('', {
      validators: [
        Validators.required,
        singleLineValidator(),
        trimmedLengthValidator(SUBJECT_MIN_LENGTH, SUBJECT_MAX_LENGTH),
      ],
    }),
    senderIdentity: this.fb.nonNullable.control('', {
      validators: [Validators.maxLength(IDENTITY_MAX_LENGTH), singleLineValidator()],
    }),
    replyEmail: this.fb.nonNullable.control('', {
      validators: [Validators.maxLength(EMAIL_MAX_LENGTH), optionalEmailValidator()],
    }),
    descriptionMarkdown: this.fb.nonNullable.control('', {
      validators: [
        Validators.required,
        descriptionLengthValidator(
          (raw) => resolveMarkdownForSubmit(raw, this.attachedImages()).markdown,
        ),
      ],
    }),
    website: this.fb.nonNullable.control(''),
  });

  readonly status = signal<ContactPageStatus>('editing');
  readonly secondsLeft = signal<number>(0);
  readonly submitAttempted = signal<boolean>(false);
  readonly errorMessageKey = signal<string | null>(null);
  readonly errorAnnouncement = signal<string>('');
  readonly imageNoticeKey = signal<string | null>(null);
  readonly imageNoticeParams = signal<Record<string, string | number>>({});

  protected readonly waitLabel = computed(() => toWaitLabel(this.secondsLeft()));
  protected readonly showSupportEmail = computed<boolean>(() =>
    SUPPORT_EMAIL_ERROR_KEYS.has(this.errorMessageKey() ?? ''),
  );

  readonly currentLang = this.i18n.currentLang;
  readonly isDarkTheme = this.themeService.isDark;
  readonly isOffline = this.networkStatus.offline;
  readonly challengeStatus = this.challengeFacade.status;
  readonly isAuthenticated = this.authService.isAuthenticated;

  readonly authenticatedLogin = computed<string | null>(() => {
    const login = this.authService.user()?.login?.trim();
    return login ? login : null;
  });

  readonly selectedCategory = signal<ContactSupportCategory | null>(null);
  readonly descriptionValue = signal<string>('');

  readonly showSecurityAbuseNotice = computed<boolean>(
    () => this.selectedCategory() === 'security_abuse',
  );

  readonly showPrivacyLgpdNotice = computed<boolean>(
    () => this.selectedCategory() === 'privacy_lgpd',
  );

  readonly effectiveImageOptions = computed<RichTextImageOptions | null>(() => {
    const localCfg = this.uiBehavior.contactForm.images;
    const apiImagesEnabled = this.challengeFacade.imagesEnabled();
    if (!localCfg.enabled || apiImagesEnabled === false) {
      return null;
    }
    return {
      enabled: true,
      maxCount: localCfg.maxCount,
      maxTotalBytes: localCfg.maxTotalBytes,
      maxDimensionPx: localCfg.maxDimensionPx,
    };
  });

  readonly isFormDisabled = computed<boolean>(() => this.status() === 'submitting');
  readonly isSubmitDisabled = computed<boolean>(
    () => this.status() === 'submitting' || this.status() === 'blocked' || this.isOffline(),
  );

  private blockEndsAtMs = 0;
  private countdownTimerId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.clearCountdownTimer();
    });
  }

  hasUnsavedChanges(): boolean {
    if (this.status() === 'success') {
      return false;
    }
    const raw = this.form.getRawValue();
    return (
      raw.category !== null ||
      raw.subject.trim().length > 0 ||
      raw.senderIdentity.trim().length > 0 ||
      raw.replyEmail.trim().length > 0 ||
      raw.descriptionMarkdown.trim().length > 0 ||
      this.attachedImages().length > 0
    );
  }

  // Arquivo solto fora do editor seria aberto pelo navegador e a mensagem se perderia.
  protected preventFileNavigation(event: Event): void {
    const transfer = (event as DragEvent).dataTransfer;
    if (Array.from(transfer?.types ?? []).includes('Files')) {
      event.preventDefault();
    }
  }

  protected onFirstInteraction(): void {
    this.challengeFacade.ensureStarted();
  }

  protected onCategoryChange(category: ContactSupportCategory): void {
    this.onFirstInteraction();
    this.selectedCategory.set(category);
    this.form.controls.category.setValue(category);
    this.form.controls.category.markAsTouched();
    this.form.controls.category.updateValueAndValidity();
  }

  protected onDescriptionChange(value: string): void {
    this.onFirstInteraction();
    this.descriptionValue.set(value);
    this.form.controls.descriptionMarkdown.setValue(value);
    this.form.controls.descriptionMarkdown.markAsDirty();
    this.form.controls.descriptionMarkdown.updateValueAndValidity();
  }

  protected onDescriptionBlur(event?: FocusEvent): void {
    const currentTarget = event?.currentTarget as HTMLElement | null;
    const relatedTarget = event?.relatedTarget as Node | null;
    if (currentTarget && relatedTarget && currentTarget.contains(relatedTarget)) {
      return;
    }
    this.form.controls.descriptionMarkdown.markAsTouched();
  }

  protected onImagesChange(images: readonly RichTextAttachedImage[]): void {
    this.attachedImages.set(images);
  }

  protected onImageRejected(rejection: RichTextImageRejection): void {
    const maxCount = rejection.maxCount ?? this.uiBehavior.contactForm.images.maxCount;
    const maxTotalBytes =
      rejection.maxTotalBytes ?? this.uiBehavior.contactForm.images.maxTotalBytes;
    const maxSize = `${Math.round(maxTotalBytes / 1000)} KB`;
    this.imageNoticeParams.set({ maxCount, maxSize });

    switch (rejection.reason) {
      case 'disabled':
        this.imageNoticeKey.set('contactImagesErrorDisabled');
        return;
      case 'invalid_type':
        this.imageNoticeKey.set('contactImagesErrorType');
        return;
      case 'too_large':
        this.imageNoticeKey.set('contactImagesErrorSize');
        return;
      case 'limit_count':
        this.imageNoticeKey.set('contactImagesErrorCount');
        return;
      case 'external_blocked':
        this.imageNoticeKey.set('contactImagesExternalBlocked');
        return;
      case 'processing_failed':
        this.imageNoticeKey.set('contactImagesErrorInvalid');
        return;
    }
  }

  protected onUseMyLogin(): void {
    const login = this.authenticatedLogin();
    if (!login || this.isFormDisabled()) {
      return;
    }
    this.onFirstInteraction();
    this.form.controls.senderIdentity.setValue(login);
    this.form.controls.senderIdentity.markAsDirty();
    this.form.controls.senderIdentity.markAsTouched();
  }

  protected onRetryChallenge(): void {
    this.challengeFacade.refresh();
  }

  protected showFieldError(controlName: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[controlName];
    // Texto muito longo aparece na hora, sem esperar o campo perder o foco.
    return (
      control.invalid &&
      (control.touched || this.submitAttempted() || control.hasError('trimmedMaxLength'))
    );
  }

  protected getSubjectErrorKey(): string | null {
    const ctrl = this.form.controls.subject;
    if (!this.showFieldError('subject')) {
      return null;
    }
    if (ctrl.hasError('required')) {
      return 'contactErrorSubjectRequired';
    }
    if (ctrl.hasError('singleLine')) {
      return 'contactErrorSubjectSingleLine';
    }
    return 'contactErrorSubjectLength';
  }

  protected getIdentityErrorKey(): string | null {
    return this.showFieldError('senderIdentity') ? 'contactErrorIdentityLength' : null;
  }

  protected getEmailErrorKey(): string | null {
    const ctrl = this.form.controls.replyEmail;
    if (!this.showFieldError('replyEmail')) {
      return null;
    }
    if (ctrl.hasError('maxlength')) {
      return 'contactErrorEmailLength';
    }
    return 'contactErrorEmailInvalid';
  }

  protected getDescriptionErrorKey(): string | null {
    const ctrl = this.form.controls.descriptionMarkdown;
    if (!this.showFieldError('descriptionMarkdown')) {
      return null;
    }
    if (ctrl.hasError('required')) {
      return 'contactErrorDescriptionRequired';
    }
    if (ctrl.hasError('trimmedMaxLength')) {
      return 'contactErrorDescriptionTooLong';
    }
    return 'contactErrorDescriptionLength';
  }

  async onSubmit(): Promise<void> {
    if (this.isSubmitDisabled()) {
      return;
    }

    this.submitAttempted.set(true);
    this.errorMessageKey.set(null);
    this.errorAnnouncement.set('');
    this.imageNoticeKey.set(null);
    this.imageNoticeParams.set({});
    this.form.markAllAsTouched();

    const raw = this.form.getRawValue();

    if (this.form.invalid || raw.category === null) {
      this.focusFirstInvalidField();
      return;
    }

    const resolved = resolveMarkdownForSubmit(raw.descriptionMarkdown, this.attachedImages());

    this.status.set('submitting');
    this.challengeFacade.ensureStarted();

    let challenge;
    try {
      challenge = await this.challengeFacade.getSolutionForSubmit();
    } catch (error: unknown) {
      this.handleChallengeError(error);
      this.focusFailureAfterRender();
      return;
    }

    const payload: ContactSubmissionPayload = {
      category: raw.category,
      subject: raw.subject.trim(),
      senderIdentity: raw.senderIdentity.trim() || null,
      replyEmail: raw.replyEmail.trim() || null,
      descriptionMarkdown: resolved.markdown,
      website: raw.website,
      challenge,
    };

    try {
      // Sair da página não cancela o POST: a mensagem já enviada pela pessoa ainda deve chegar ao suporte.
      await firstValueFrom(this.contactApi.submit(payload, resolved.orderedImages));
      this.handleSubmitSuccess();
    } catch (error: unknown) {
      this.handleSubmitError(error);
      this.challengeFacade.resetAfterSubmit();
      this.focusFailureAfterRender();
    }
  }

  protected onSendAnother(): void {
    this.clearCountdownTimer();
    this.errorMessageKey.set(null);
    this.errorAnnouncement.set('');
    this.imageNoticeKey.set(null);
    this.submitAttempted.set(false);
    this.status.set('editing');
    this.challengeFacade.ensureStarted();
  }

  private handleSubmitSuccess(): void {
    this.clearCountdownTimer();
    this.form.reset({
      category: null,
      subject: '',
      senderIdentity: '',
      replyEmail: '',
      descriptionMarkdown: '',
      website: '',
    });
    this.selectedCategory.set(null);
    this.descriptionValue.set('');
    this.attachedImages.set([]);
    this.submitAttempted.set(false);
    this.errorMessageKey.set(null);
    this.imageNoticeKey.set(null);
    this.status.set('success');

    // O título só existe depois da próxima renderização.
    if (!this.destroyRef.destroyed) {
      afterNextRender(() => this.successHeadingRef()?.nativeElement.focus(), {
        injector: this.injector,
      });
    }
  }

  private handleChallengeError(error: unknown): void {
    if (!(error instanceof ContactApiError)) {
      this.errorMessageKey.set('contactErrorChallengeInvalid');
      this.status.set('failed');
      this.challengeFacade.resetAfterSubmit();
      return;
    }

    this.handleSubmitError(error);

    // No limite de taxa, uma nova busca imediata só repetiria o 429.
    if (error.kind !== 'rateLimited') {
      this.challengeFacade.resetAfterSubmit();
    }
  }

  private handleSubmitError(error: unknown): void {
    const apiError =
      error instanceof ContactApiError
        ? error
        : new ContactApiError({
            kind: 'unavailable',
            statusCode: 503,
            message: 'contact_unavailable',
          });

    // Status 0 com o navegador online é indisponibilidade do serviço, não falta de internet.
    const kind = apiError.kind === 'offline' && !this.isOffline() ? 'unavailable' : apiError.kind;

    switch (kind) {
      case 'duplicate':
      case 'rateLimited': {
        const seconds = Math.max(1, apiError.retryAfterSeconds ?? 60);
        const key =
          kind === 'duplicate' ? 'contactErrorDuplicateBlocked' : 'contactErrorRateLimited';
        this.errorMessageKey.set(key);
        this.status.set('blocked');
        this.startCountdown(seconds, key);
        return;
      }
      case 'offline':
        this.errorMessageKey.set('contactErrorOffline');
        this.errorAnnouncement.set('');
        this.status.set('failed');
        return;
      case 'unconfirmed':
        this.errorMessageKey.set('contactErrorUnconfirmed');
        this.errorAnnouncement.set('');
        this.status.set('failed');
        return;
      case 'tooLarge':
        this.errorMessageKey.set('contactErrorTooLarge');
        this.errorAnnouncement.set('');
        this.status.set('failed');
        return;
      case 'challenge': {
        const key = this.mapChallengeErrorKey(apiError.errorCode);
        this.errorMessageKey.set(key);
        this.errorAnnouncement.set('');
        this.status.set('failed');
        return;
      }
      case 'validation': {
        const allOnFields = this.markApiFieldErrors(apiError.fieldErrors);
        this.markDescriptionTooLong(apiError.errorCode);
        const key = this.mapValidationErrorKey(apiError.errorCode);
        // A mensagem genérica só sobra quando algum erro não tem campo onde aparecer.
        this.errorMessageKey.set(allOnFields && key === 'contactErrorGeneric' ? null : key);
        this.errorAnnouncement.set('');
        this.status.set('failed');
        return;
      }
      case 'unavailable':
      default:
        this.errorMessageKey.set('contactErrorUnavailable');
        this.errorAnnouncement.set('');
        this.status.set('failed');
        return;
    }
  }

  // O erro fica até a próxima edição, quando os validadores do controle são reavaliados.
  private markApiFieldErrors(fieldErrors: ContactApiError['fieldErrors']): boolean {
    const names = Object.keys(fieldErrors ?? {});
    let allOnFields = names.length > 0;
    for (const name of names) {
      const controlName = API_FIELD_CONTROLS.get(name.toLowerCase());
      if (!controlName) {
        allOnFields = false;
        continue;
      }
      const control = this.form.controls[controlName];
      control.setErrors({ server: true });
      control.markAsTouched();
    }
    return allOnFields;
  }

  // Erro de campo foca o campo; os demais, o resumo no topo (a rolagem segue o CSS global).
  // Os campos ainda estão desabilitados pelo envio até a próxima renderização.
  private focusFailureAfterRender(): void {
    if (this.destroyRef.destroyed) {
      return;
    }
    afterNextRender(
      () => {
        if (this.form.invalid) {
          this.focusFirstInvalidField();
          return;
        }
        this.errorSummaryRef()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  private markDescriptionTooLong(errorCode?: string): void {
    if (errorCode !== CONTACT_ERROR_CODES.descriptionTooLong) {
      return;
    }
    const control = this.form.controls.descriptionMarkdown;
    control.setErrors({ trimmedMaxLength: { requiredLength: DESCRIPTION_MAX_LENGTH } });
    control.markAsTouched();
  }

  private mapChallengeErrorKey(errorCode?: string): string {
    switch (errorCode) {
      case CONTACT_ERROR_CODES.challengeExpired:
        return 'contactErrorChallengeExpired';
      case CONTACT_ERROR_CODES.challengeTooFast:
        return 'contactErrorChallengeTooFast';
      case CONTACT_ERROR_CODES.challengeAlreadyUsed:
        return 'contactErrorChallengeAlreadyUsed';
      default:
        return 'contactErrorChallengeInvalid';
    }
  }

  private mapValidationErrorKey(errorCode?: string): string {
    switch (errorCode) {
      case CONTACT_ERROR_CODES.descriptionTooLong:
        return 'contactErrorDescriptionTooLong';
      case CONTACT_ERROR_CODES.imagesDisabled:
        return 'contactErrorImagesDisabled';
      case CONTACT_ERROR_CODES.imageInvalid:
        return 'contactErrorImageInvalid';
      case CONTACT_ERROR_CODES.imageLimit:
        return 'contactErrorImageLimit';
      default:
        return 'contactErrorGeneric';
    }
  }

  private startCountdown(seconds: number, messageKey: string): void {
    this.clearCountdownTimer();
    // A resposta pode chegar depois de a pessoa sair da página.
    if (this.destroyRef.destroyed) {
      return;
    }
    this.blockEndsAtMs = Date.now() + seconds * 1000;
    this.secondsLeft.set(seconds);
    const { key, count } = toWaitLabel(seconds);
    const wait = this.i18n.translateUi(key, { count });
    this.errorAnnouncement.set(this.i18n.translateUi(messageKey, { wait }));

    this.countdownTimerId = setInterval(() => {
      const remaining = Math.ceil((this.blockEndsAtMs - Date.now()) / 1000);
      if (remaining <= 0) {
        this.clearCountdownTimer();
        this.secondsLeft.set(0);
        this.errorMessageKey.set(null);
        this.status.set('editing');
        this.errorAnnouncement.set(this.i18n.translateUi('contactRateLimitEnded'));
        if (this.challengeStatus() === 'error') {
          this.challengeFacade.refresh();
        }
        return;
      }
      this.secondsLeft.set(remaining);
    }, 1000);
  }

  private clearCountdownTimer(): void {
    if (this.countdownTimerId !== null) {
      clearInterval(this.countdownTimerId);
      this.countdownTimerId = null;
    }
  }

  private focusFirstInvalidField(): void {
    if (this.form.controls.category.invalid) {
      const firstRadio = document.querySelector<HTMLButtonElement>(
        'app-contact-category-select button[role="radio"]',
      );
      firstRadio?.focus();
      return;
    }
    if (this.form.controls.subject.invalid) {
      this.subjectInputRef()?.nativeElement.focus();
      return;
    }
    if (this.form.controls.senderIdentity.invalid) {
      this.identityInputRef()?.nativeElement.focus();
      return;
    }
    if (this.form.controls.replyEmail.invalid) {
      this.emailInputRef()?.nativeElement.focus();
      return;
    }
    const textarea = document.querySelector<HTMLTextAreaElement>('app-rich-text-editor textarea');
    textarea?.focus();
  }
}
