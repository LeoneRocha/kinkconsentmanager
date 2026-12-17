import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import {
  AUTH_MESSAGE_KEYS,
  AuthApiError,
  LoginRequest,
  ResendActivationRequest,
} from '../../../../core/models';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES, APP_ROUTE_URLS } from '../../../../core/routes';
import {
  AuthService,
  ChecklistAutosaveService,
  I18nService,
  NetworkStatusService,
  TermsAcceptanceModalService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import {
  AuthExternalSectionComponent,
  AuthLoginFormComponent,
  AuthResendActivationFormComponent,
} from '../../components';
import { sanitizeReturnUrl } from '../../../../core/utils/return-url.helper';
import { AppMascotComponent } from '../../../../shared/components/app-mascot';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

const EXTERNAL_REDIRECT_ERROR_KEYS: Readonly<Record<string, string>> = {
  account_inactive: 'authExternalAccountInactive',
  too_many_attempts: 'authExternalTooManyAttempts',
  not_supported: 'authExternalNotSupported',
  provider_unavailable: 'authExternalUnavailable',
};

/**
 * Página dedicada de login (`/signin`), sem Painel Inicial nem Ferramentas.
 */
@Component({
  selector: 'app-signin-page',
  imports: [
    AppMascotComponent,
    SchemaTranslatePipe,
    AuthLoginFormComponent,
    AuthResendActivationFormComponent,
    AuthExternalSectionComponent,
  ],
  templateUrl: './signin-page.component.html',
  styleUrl: './signin-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SigninPageComponent implements OnInit {
  private readonly document = inject(DOCUMENT);
  private readonly authService = inject(AuthService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly profileState = inject(UserProfileStateService);
  private readonly termsModal = inject(TermsAcceptanceModalService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly networkStatus = inject(NetworkStatusService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAuthLoading = this.authService.isLoading;
  protected readonly authError = this.authService.errorMessage;
  protected readonly prefillLogin = signal<string>('');
  protected readonly pendingActivation = signal<boolean>(false);
  protected readonly resendEmail = signal<string>('');
  protected readonly pendingInfo = signal<string | null>(null);
  protected readonly resendSuccess = signal<string | null>(null);
  /** Verdadeiro quando a sessão expirou (`reason=expired`): exibe o diabinho dormindo. */
  protected readonly sessionExpired = signal<boolean>(false);
  private returnUrl: string | null = null;

  ngOnInit(): void {
    if (this.document) {
      this.document.title = APP_ROUTE_TITLES.signin;
    }

    const loginFromQuery = this.route.snapshot.queryParamMap.get('login')?.trim() ?? '';
    const loginFromState =
      typeof history !== 'undefined' &&
      history.state &&
      typeof (history.state as { login?: unknown }).login === 'string'
        ? ((history.state as { login: string }).login ?? '').trim()
        : '';
    this.prefillLogin.set(loginFromQuery || loginFromState);
    this.sessionExpired.set(this.route.snapshot.queryParamMap.get('reason') === 'expired');
    const candidate = sanitizeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
    this.returnUrl = candidate && !this.isSigninUrl(candidate) ? candidate : null;
    this.authService.clearError();
    this.handleExternalRedirectFragment();
  }

  private handleExternalRedirectFragment(): void {
    const view = this.document?.defaultView;
    const rawHash = view?.location?.hash ?? '';
    if (!rawHash || rawHash.length <= 1) {
      return;
    }

    const params = new URLSearchParams(rawHash.slice(1));
    const extCode = params.get('ext_code')?.trim() ?? '';
    const extError = params.get('ext_error')?.trim() ?? '';
    if (!extCode && !extError) {
      return;
    }

    view?.history?.replaceState?.(
      null,
      '',
      `${view.location.pathname ?? ''}${view.location.search ?? ''}`,
    );

    if (extError) {
      const errorKey = EXTERNAL_REDIRECT_ERROR_KEYS[extError] ?? 'authExternalError';
      this.feedback.error(this.i18n.translateUi(errorKey));
      return;
    }

    this.exchangeExternalRedirectCode(extCode);
  }

  private exchangeExternalRedirectCode(extCode: string): void {
    this.authService
      .exchangeExternalRedirectCode(extCode)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (session) => {
          if (session.isNewAccount) {
            this.feedback.info(
              this.i18n.translateUi('authExternalAccountCreated', { login: session.user.login }),
            );
          } else {
            this.feedback.success(this.i18n.translateUi('authLoginSuccess'));
          }
          this.termsModal.handlePostLoginTerms(
            session.user.hasAcceptedCurrentTerms,
            () => {
              this.navigateAfterLogin();
              void this.autosave.syncOnSessionStarted();
              void this.profileState.prefetchOnLoginAsync();
            },
            this.returnUrl ?? undefined,
          );
        },
        error: () => undefined,
      });
  }

  protected handleLogin(payload: LoginRequest): void {
    this.authService
      .login(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (user) => {
          this.feedback.success(this.i18n.translateUi('authLoginSuccess'));
          this.termsModal.handlePostLoginTerms(
            user.hasAcceptedCurrentTerms,
            () => {
              this.navigateAfterLogin();
              void this.autosave.syncOnSessionStarted();
              void this.profileState.prefetchOnLoginAsync();
            },
            this.returnUrl ?? undefined,
          );
        },
        error: (error: unknown) => {
          if (
            error instanceof AuthApiError &&
            error.messageKey === AUTH_MESSAGE_KEYS.accountPendingActivation
          ) {
            this.enterPendingActivation(payload.loginOrEmail);
          }
        },
      });
  }

  /** Após o login volta ao `returnUrl` sanitizado (replaceUrl); sem ele segue ao dashboard. */
  private navigateAfterLogin(): void {
    this.networkStatus.clearSessionExpired();
    if (this.returnUrl) {
      void this.router.navigateByUrl(this.returnUrl, { replaceUrl: true });
      return;
    }
    void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
  }

  private isSigninUrl(url: string): boolean {
    return (
      url === APP_ROUTE_URLS.signin ||
      url.startsWith(`${APP_ROUTE_URLS.signin}?`) ||
      url.startsWith(`${APP_ROUTE_URLS.signin}/`)
    );
  }

  protected handleResend(payload: ResendActivationRequest): void {
    this.resendSuccess.set(null);
    this.authService
      .resendActivation(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          const message = this.i18n.translateUi('authResendActivationSuccess');
          this.resendSuccess.set(message);
          this.feedback.success(message);
        },
        error: () => undefined,
      });
  }

  protected leavePendingActivation(): void {
    this.authService.clearError();
    this.pendingActivation.set(false);
    this.pendingInfo.set(null);
    this.resendSuccess.set(null);
  }

  protected goToForgotPassword(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.authForgotPassword);
  }

  protected goToSignUp(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.signUp);
  }

  protected goToDashboard(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
  }

  private enterPendingActivation(loginOrEmail: string): void {
    const candidate = loginOrEmail.trim();
    this.authService.clearError();
    this.resendEmail.set(candidate.includes('@') ? candidate : '');
    this.pendingInfo.set(this.i18n.translateUi('authAccountPendingActivation'));
    this.resendSuccess.set(null);
    this.pendingActivation.set(true);
  }
}
