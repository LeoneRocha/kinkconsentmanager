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
import { ForgotPasswordRequest } from '../../../../core/models';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES } from '../../../../core/routes';
import { AuthService, I18nService, UiFeedbackHostService } from '../../../../core/services';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { environment } from '../../../../../environments/environment';
import { AuthForgotPasswordFormComponent } from '../../components';

/**
 * Página de recuperação de senha (`/auth/forgot-password`): solicita senha temporária por e-mail.
 */
@Component({
  selector: 'app-forgot-password-page',
  imports: [AuthForgotPasswordFormComponent, SchemaTranslatePipe],
  templateUrl: './forgot-password-page.component.html',
  styleUrl: './forgot-password-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAuthLoading = this.authService.isLoading;
  protected readonly authError = this.authService.errorMessage;
  protected readonly successMessage = signal<string | null>(null);
  /** Segundos restantes do cooldown (0 = liberado). */
  protected readonly cooldownRemainingSeconds = signal(0);

  private readonly requestedEmail = signal<string>('');
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearCooldownTimer());
  }

  ngOnInit(): void {
    if (typeof document !== 'undefined') {
      document.title = APP_ROUTE_TITLES.authForgotPassword;
    }
    this.authService.clearError();
  }

  protected handleSubmit(payload: ForgotPasswordRequest): void {
    if (this.cooldownRemainingSeconds() > 0) {
      return;
    }

    this.successMessage.set(null);
    this.requestedEmail.set(payload.email);
    this.authService
      .forgotPassword(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          const message = this.i18n.translateUi('authForgotPasswordSuccess');
          this.successMessage.set(message);
          this.feedback.success(message);
          this.startCooldown();
        },
        error: () => undefined,
      });
  }

  protected goToReset(): void {
    this.authService.clearError();
    const email = this.requestedEmail();
    void this.router.navigate(
      APP_ROUTE_COMMANDS.authResetPassword,
      email ? { queryParams: { email } } : undefined,
    );
  }

  protected goToSignIn(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.signin);
  }

  protected goToDashboard(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
  }

  private startCooldown(): void {
    this.clearCooldownTimer();
    const totalSeconds = Math.max(0, environment.authWait.passwordRecoveryCooldownSeconds);
    if (totalSeconds <= 0) {
      this.cooldownRemainingSeconds.set(0);
      return;
    }

    this.cooldownRemainingSeconds.set(totalSeconds);
    this.cooldownTimer = setInterval(() => {
      const next = this.cooldownRemainingSeconds() - 1;
      if (next <= 0) {
        this.cooldownRemainingSeconds.set(0);
        this.clearCooldownTimer();
        return;
      }
      this.cooldownRemainingSeconds.set(next);
    }, 1000);
  }

  private clearCooldownTimer(): void {
    if (this.cooldownTimer !== null) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }
}
