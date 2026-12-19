import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  afterNextRender,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES, APP_ROUTE_URLS } from '../../../../core/routes';
import { sanitizeReturnUrl } from '../../../../core/utils/return-url.helper';
import {
  AccountApiService,
  AuthService,
  ChecklistAutosaveService,
  I18nService,
  TERMS_ACCEPTANCE_CONFIG,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { TermsContentComponent } from '../../../../shared/components/terms-content';
import { SchemaTranslatePipe } from '../../../../shared/pipes/schema-translate.pipe';

/**
 * Página dedicada centralizada de aceitação dos Termos de Uso (`/terms/accept`),
 * exibida no centro da tela após login sem aceite vigente ou via `termsAcceptanceGuard`.
 */
@Component({
  selector: 'app-terms-acceptance-page',
  imports: [MatButtonModule, SchemaTranslatePipe, TermsContentComponent],
  templateUrl: './terms-acceptance-page.component.html',
  styleUrl: './terms-acceptance-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsAcceptancePageComponent implements OnInit {
  private readonly document = inject(DOCUMENT);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly accountApi = inject(AccountApiService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly profileState = inject(UserProfileStateService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly termsConfig = inject(TERMS_ACCEPTANCE_CONFIG);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly accepted = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly returnUrl = signal<string>(APP_ROUTE_URLS.dashboard);
  /** Libera a caixa de aceite: o fim da leitura só habilita, quem marca é a pessoa. */
  protected readonly hasReachedEnd = signal(false);
  private readonly termsScroll = viewChild<ElementRef<HTMLElement>>('termsScroll');
  private static readonly scrollEndThresholdPx = 16;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    afterNextRender(() => {
      const container = this.termsScroll()?.nativeElement;
      if (!container) {
        return;
      }

      this.enableIfReachedEnd(container);
      if (this.hasReachedEnd() || typeof ResizeObserver === 'undefined') {
        return;
      }

      // Reavalia quando o contêiner ou o conteúdo mudam de tamanho; só pode habilitar a caixa.
      const observer = new ResizeObserver(() => this.enableIfReachedEnd(container));
      this.resizeObserver = observer;
      observer.observe(container);
      Array.from(container.children).forEach((child) => observer.observe(child));
    });

    this.destroyRef.onDestroy(() => this.disconnectResizeObserver());

    effect(() => {
      if (!this.authService.isAuthenticated()) {
        void this.router.navigate([...APP_ROUTE_COMMANDS.landing], { replaceUrl: true });
      }
    });
  }

  ngOnInit(): void {
    if (this.document) {
      this.document.title = APP_ROUTE_TITLES.termsAccept;
    }

    const targetUrl = this.sanitizeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
    this.returnUrl.set(targetUrl);

    if (!this.authService.isAuthenticated()) {
      void this.router.navigate([...APP_ROUTE_COMMANDS.landing], { replaceUrl: true });
      return;
    }

    if (!this.termsConfig.enabled || !this.authService.needsTermsAcceptance()) {
      void this.autosave.syncOnSessionStarted();
      void this.profileState.prefetchOnLoginAsync();
      void this.router.navigateByUrl(targetUrl, { replaceUrl: true });
    }
  }

  protected onToggleAccepted(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.accepted.set(Boolean(target?.checked));
    this.errorMessage.set(null);
  }

  protected onTermsScroll(event: Event): void {
    if (this.hasReachedEnd()) {
      return;
    }

    const container = event.target as HTMLElement | null;
    if (!container) {
      return;
    }

    this.enableIfReachedEnd(container);
  }

  private enableIfReachedEnd(container: HTMLElement): void {
    if (this.hasReachedEnd()) {
      return;
    }

    const thresholdPx = TermsAcceptancePageComponent.scrollEndThresholdPx;
    if (container.scrollTop + container.clientHeight >= container.scrollHeight - thresholdPx) {
      this.hasReachedEnd.set(true);
      // A caixa já foi liberada e nunca volta a bloquear: o observer não tem mais função.
      this.disconnectResizeObserver();
    }
  }

  private disconnectResizeObserver(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  protected onIgnore(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.feedback.warning(this.i18n.translateUi('termsAcceptanceBlockedNotice'));
    void this.router.navigate([...APP_ROUTE_COMMANDS.landing]);
  }

  protected onConfirm(): void {
    if (!this.accepted() || this.isSubmitting()) {
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    this.accountApi
      .acceptTerms()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.feedback.success(this.i18n.translateUi('termsAcceptanceSavedSuccess'));
          void this.autosave.syncOnSessionStarted();
          void this.profileState.prefetchOnLoginAsync();
          void this.router.navigateByUrl(this.returnUrl(), { replaceUrl: true });
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          const msg =
            err instanceof Error && err.message.trim()
              ? err.message.trim()
              : this.i18n.translateUi('termsAcceptanceBlockedNotice');
          this.errorMessage.set(msg);
        },
      });
  }

  private sanitizeReturnUrl(raw: string | null): string {
    const candidate = sanitizeReturnUrl(raw);
    if (
      candidate === null ||
      candidate === APP_ROUTE_URLS.termsAccept ||
      candidate.startsWith(`${APP_ROUTE_URLS.termsAccept}/`) ||
      candidate.startsWith(`${APP_ROUTE_URLS.termsAccept}?`)
    ) {
      return APP_ROUTE_URLS.dashboard;
    }
    return candidate;
  }
}
