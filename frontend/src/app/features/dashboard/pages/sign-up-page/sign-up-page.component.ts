import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { RegisterRequest } from '../../../../core/models';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES, APP_ROUTE_URLS } from '../../../../core/routes';
import { AuthService, I18nService, UiFeedbackHostService } from '../../../../core/services';
import { AuthRegisterFormComponent } from '../../components';

/**
 * Página dedicada de cadastro (`/sign_up`), sem Painel Inicial nem Ferramentas.
 */
@Component({
  selector: 'app-sign-up-page',
  imports: [AuthRegisterFormComponent],
  templateUrl: './sign-up-page.component.html',
  styleUrl: './sign-up-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAuthLoading = this.authService.isLoading;
  protected readonly authError = this.authService.errorMessage;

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
        next: (createdUser) => {
          this.feedback.success(this.i18n.translateUi('authRegisterSuccess'));
          void this.router.navigate([APP_ROUTE_URLS.signin], {
            queryParams: { login: createdUser.login },
            state: { login: createdUser.login },
          });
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
}
