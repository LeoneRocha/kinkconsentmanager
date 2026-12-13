import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import {
  AUTH_MESSAGE_KEYS,
  RegisterOutcome,
  RegisterRequest,
  ResendActivationRequest,
} from '../../../../core/models';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES, APP_ROUTE_URLS } from '../../../../core/routes';
import {
  AuthService,
  I18nService,
  TermsAcceptanceModalService,
  UiFeedbackHostService,
} from '../../../../core/services';
import {
  AuthExternalSectionComponent,
  AuthRegisterFormComponent,
  AuthResendActivationFormComponent,
} from '../../components';

/**
 * Página dedicada de cadastro (`/sign_up`), sem Painel Inicial nem Ferramentas.
 */
@Component({
  selector: 'app-sign-up-page',
  imports: [
    AuthRegisterFormComponent,
    AuthResendActivationFormComponent,
    AuthExternalSectionComponent,
  ],
  templateUrl: './sign-up-page.component.html',
  styleUrl: './sign-up-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly termsModal = inject(TermsAcceptanceModalService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAuthLoading = this.authService.isLoading;
  protected readonly authError = this.authService.errorMessage;
  protected readonly pendingEmail = signal<string | null>(null);
  protected readonly pendingInfo = signal<string | null>(null);
  protected readonly resendSuccess = signal<string | null>(null);

  ngOnInit(): void {
    if (typeof document !== 'undefined') {
      document.title = APP_ROUTE_TITLES.signUp;
    }
    this.authService.clearError();
  }

  protected handleRegister(payload: RegisterRequest): void {
    this.authService
      .register(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (outcome) => {
          this.handleRegisterOutcome(outcome);
        },
        error: () => undefined,
      });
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

  protected goToSignIn(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.signin);
  }

  protected goToDashboard(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
  }

  protected openTermsReader(): void {
    this.termsModal.openTermsReader();
  }

  private handleRegisterOutcome(outcome: RegisterOutcome): void {
    if (outcome.kind === 'pendingActivation') {
      const isExistingPending = outcome.messageKey === AUTH_MESSAGE_KEYS.accountPendingActivation;
      this.pendingInfo.set(
        this.i18n.translateUi(
          isExistingPending ? 'authAccountPendingActivation' : 'authRegisterPendingActivation',
        ),
      );
      if (!isExistingPending) {
        this.feedback.success(this.i18n.translateUi('authRegisterPendingActivation'));
      }
      this.resendSuccess.set(null);
      this.pendingEmail.set(outcome.email);
      return;
    }

    this.feedback.success(this.i18n.translateUi('authRegisterSuccess'));
    void this.router.navigate([APP_ROUTE_URLS.signin], {
      queryParams: { login: outcome.user.login },
      state: { login: outcome.user.login },
    });
  }
}
