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
import { ResetPasswordWithTemporaryRequest } from '../../../../core/models';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES } from '../../../../core/routes';
import { AuthService, I18nService, UiFeedbackHostService } from '../../../../core/services';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { AuthResetPasswordFormComponent } from '../../components';

/**
 * Página de redefinição de senha (`/auth/reset-password`) com senha temporária e e-mail opcional via `?email=`.
 */
@Component({
  selector: 'app-reset-password-page',
  imports: [AuthResetPasswordFormComponent, SchemaTranslatePipe],
  templateUrl: './reset-password-page.component.html',
  styleUrl: './reset-password-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAuthLoading = this.authService.isLoading;
  protected readonly authError = this.authService.errorMessage;
  protected readonly prefillEmail = signal<string>('');

  ngOnInit(): void {
    if (typeof document !== 'undefined') {
      document.title = APP_ROUTE_TITLES.authResetPassword;
    }

    this.prefillEmail.set(this.route.snapshot.queryParamMap.get('email')?.trim() ?? '');
    this.authService.clearError();
  }

  protected handleSubmit(payload: ResetPasswordWithTemporaryRequest): void {
    this.authService
      .resetPasswordWithTemporary(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.feedback.success(this.i18n.translateUi('authResetPasswordSuccess'));
          void this.router.navigate(APP_ROUTE_COMMANDS.signin);
        },
        error: () => undefined,
      });
  }

  protected goToForgot(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.authForgotPassword);
  }

  protected goToSignIn(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.signin);
  }
}
