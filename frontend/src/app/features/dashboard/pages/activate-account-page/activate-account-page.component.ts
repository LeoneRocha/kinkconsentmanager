import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { ResendActivationRequest } from '../../../../core/models';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES } from '../../../../core/routes';
import { AuthService, I18nService, UiFeedbackHostService } from '../../../../core/services';
import { AppLoadingComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { AuthResendActivationFormComponent } from '../../components';

export type ActivateAccountStatus = 'activating' | 'success' | 'failed';

/**
 * Página de ativação de conta (`/auth/activate?token=`): consome o token e, em falha, oferece reenvio do link.
 */
@Component({
  selector: 'app-activate-account-page',
  imports: [AppLoadingComponent, AuthResendActivationFormComponent, SchemaTranslatePipe],
  templateUrl: './activate-account-page.component.html',
  styleUrl: './activate-account-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivateAccountPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAuthLoading = this.authService.isLoading;
  protected readonly status = signal<ActivateAccountStatus>('activating');
  protected readonly failureMessage = signal<string | null>(null);
  protected readonly resendSuccess = signal<string | null>(null);
  protected readonly formError = computed(
    () => this.authService.errorMessage() ?? this.failureMessage(),
  );

  ngOnInit(): void {
    if (typeof document !== 'undefined') {
      document.title = APP_ROUTE_TITLES.authActivate;
    }

    this.authService.clearError();
    const token = this.route.snapshot.queryParamMap.get('token')?.trim() ?? '';
    if (!token) {
      this.failureMessage.set(this.i18n.translateUi('authActivateInvalid'));
      this.status.set('failed');
      return;
    }

    this.activate(token);
  }

  protected handleResend(payload: ResendActivationRequest): void {
    this.resendSuccess.set(null);
    this.authService
      .resendActivation(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          const message = this.i18n.translateUi('authResendActivationSuccess');
          this.failureMessage.set(null);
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

  private activate(token: string): void {
    this.authService
      .activateAccount({ token })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.status.set('success');
          this.feedback.success(this.i18n.translateUi('authActivateSuccess'));
        },
        error: (error: unknown) => {
          this.failureMessage.set(
            error instanceof Error
              ? error.message
              : this.i18n.translateUi('authErrorActivateFailed'),
          );
          this.authService.clearError();
          this.status.set('failed');
        },
      });
  }
}
