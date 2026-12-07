import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { ExternalIdentityRegistry } from '../../../../core/external-identity';
import {
  AccountApiError,
  DeleteAccountRequest,
  EXTERNAL_PROVIDER_NAME_KEY,
} from '../../../../core/models';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccountApiService,
  AuthService,
  ChecklistAutosaveService,
  I18nService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { ExternalSignInButtonComponent } from '../../../../shared/components/external-sign-in-button';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Painel de zona de perigo e modal de consentimento em camadas para exclusão definitiva da conta (LGPD).
 * Contas sem senha confirmam reautenticando no provedor vinculado (ID token recente, validade de 5 min no backend).
 */
@Component({
  selector: 'app-delete-account-panel',
  imports: [ReactiveFormsModule, SchemaTranslatePipe, ExternalSignInButtonComponent],
  templateUrl: './delete-account-panel.component.html',
  styleUrl: './delete-account-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteAccountPanelComponent {
  private readonly fb = inject(FormBuilder);
  private readonly accountApi = inject(AccountApiService);
  private readonly auth = inject(AuthService);
  private readonly checklistAutosave = inject(ChecklistAutosaveService);
  private readonly profileState = inject(UserProfileStateService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly registry = inject(ExternalIdentityRegistry);

  protected readonly usesPassword = computed(() => this.auth.user()?.hasPassword !== false);
  protected readonly reauthProvider = computed(() => {
    if (this.usesPassword()) {
      return null;
    }
    const linked = this.auth.user()?.linkedProviders ?? [];
    return linked.find((p) => this.registry.get(p) !== undefined) ?? linked[0] ?? null;
  });
  protected readonly canReauth = computed(() => {
    const provider = this.reauthProvider();
    return provider !== null && this.registry.get(provider) !== undefined;
  });
  protected readonly reauthProviderName = computed(() => {
    this.i18n.currentLang();
    const provider = this.reauthProvider();
    return provider ? this.i18n.translateUi(EXTERNAL_PROVIDER_NAME_KEY[provider]) : '';
  });
  protected readonly reauthToken = signal<string | null>(null);

  private readonly openButtonRef = viewChild<ElementRef<HTMLButtonElement>>('openDeleteBtn');
  private readonly modalDialogRef = viewChild<ElementRef<HTMLElement>>('modalDialog');

  protected readonly isModalOpen = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required, Validators.maxLength(100)]],
    confirmation: ['', [Validators.required]],
    understandPermanent: [false, [Validators.requiredTrue]],
  });

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  protected readonly canConfirmDelete = computed(() => {
    const value = this.formValue();
    const hasCredential = this.usesPassword()
      ? (value.currentPassword ?? '').trim().length > 0
      : this.reauthToken() !== null;
    return (
      !this.isDeleting() &&
      hasCredential &&
      (value.confirmation ?? '').trim() === 'DELETE' &&
      value.understandPermanent === true
    );
  });

  protected onReauthToken(idToken: string): void {
    this.serverError.set(null);
    this.reauthToken.set(idToken);
  }

  protected openModal(): void {
    this.serverError.set(null);
    this.reauthToken.set(null);
    this.showPassword.set(false);
    this.form.reset({
      currentPassword: '',
      confirmation: '',
      understandPermanent: false,
    });
    this.isModalOpen.set(true);
    queueMicrotask(() => {
      this.modalDialogRef()?.nativeElement.focus();
    });
  }

  protected closeModal(): void {
    if (this.isDeleting()) {
      return;
    }
    this.isModalOpen.set(false);
    this.serverError.set(null);
    this.reauthToken.set(null);
    this.form.reset({
      currentPassword: '',
      confirmation: '',
      understandPermanent: false,
    });
    queueMicrotask(() => {
      this.openButtonRef()?.nativeElement.focus();
    });
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }

  protected onEscapeKey(event: Event): void {
    event.preventDefault();
    this.closeModal();
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((current) => !current);
  }

  protected onConfirmDelete(): void {
    if (!this.canConfirmDelete()) {
      this.form.markAllAsTouched();
      return;
    }

    this.serverError.set(null);
    this.isDeleting.set(true);
    const raw = this.form.getRawValue();
    const request: DeleteAccountRequest = this.usesPassword()
      ? { currentPassword: raw.currentPassword, confirmation: raw.confirmation.trim() }
      : {
          confirmation: raw.confirmation.trim(),
          externalProvider: this.reauthProvider(),
          externalIdToken: this.reauthToken(),
        };

    this.accountApi
      .deleteAccount(request)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isDeleting.set(false);
          this.isModalOpen.set(false);
          this.reauthToken.set(null);
          this.checklistAutosave.handleLogoutCleanup();
          this.profileState.clearCache();
          void this.checklistAutosave.clearLocalOnly();
          this.auth.clearSession();
          this.feedback.success(this.i18n.translateProfile('account.delete.success'));
          void this.router.navigate([...APP_ROUTE_COMMANDS.landing], { replaceUrl: true });
        },
        error: (err: unknown) => {
          this.isDeleting.set(false);
          this.form.controls.currentPassword.setValue('');
          this.reauthToken.set(null);
          const message =
            err instanceof AccountApiError
              ? err.message
              : this.i18n.translateProfile('account.delete.errorFallback');
          this.serverError.set(message);
          this.feedback.error(message);
        },
      });
  }
}
