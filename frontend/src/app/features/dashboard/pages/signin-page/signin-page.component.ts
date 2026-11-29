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
import { LoginRequest } from '../../../../core/models';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES } from '../../../../core/routes';
import {
  AuthService,
  ChecklistAutosaveService,
  I18nService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { AuthLoginFormComponent } from '../../components';

/**
 * Página dedicada de login (`/signin`), sem Painel Inicial nem Ferramentas.
 */
@Component({
  selector: 'app-signin-page',
  imports: [AuthLoginFormComponent],
  templateUrl: './signin-page.component.html',
  styleUrl: './signin-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SigninPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAuthLoading = this.authService.isLoading;
  protected readonly authError = this.authService.errorMessage;
  protected readonly prefillLogin = signal<string>('');

  ngOnInit(): void {
    if (typeof document !== 'undefined') {
      document.title = APP_ROUTE_TITLES.signin;
    }

    const loginFromQuery = this.route.snapshot.queryParamMap.get('login')?.trim() ?? '';
    const loginFromState =
      typeof history !== 'undefined' &&
      history.state &&
      typeof (history.state as { login?: unknown }).login === 'string'
        ? ((history.state as { login: string }).login ?? '').trim()
        : '';
    this.prefillLogin.set(loginFromQuery || loginFromState);
    this.authService.clearError();
  }

  protected handleLogin(payload: LoginRequest): void {
    this.authService
      .login(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.feedback.success(this.i18n.translateUi('authLoginSuccess'));
          void this.autosave.syncOnSessionStarted();
          void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
        },
        error: () => undefined,
      });
  }

  protected goToSignUp(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.signUp);
  }

  protected goToDashboard(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
  }
}
