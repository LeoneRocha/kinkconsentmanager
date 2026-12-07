import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { ExternalIdentityRegistry } from '../../../../core/external-identity';
import { ExternalIdentityProvider, ExternalSignInMode } from '../../../../core/models';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AuthService,
  ChecklistAutosaveService,
  I18nService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { ExternalSignInButtonComponent } from '../../../../shared/components/external-sign-in-button';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Bloco "ou continuar com" das páginas de login/cadastro: um botão por provedor habilitado e o aviso de privacidade.
 * Oculto quando nenhum provedor está configurado. Pós-login idêntico ao login por senha.
 */
@Component({
  selector: 'app-auth-external-section',
  imports: [ExternalSignInButtonComponent, SchemaTranslatePipe],
  templateUrl: './auth-external-section.component.html',
  styleUrl: './auth-external-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthExternalSectionComponent {
  private readonly registry = inject(ExternalIdentityRegistry);
  private readonly authService = inject(AuthService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly profileState = inject(UserProfileStateService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = input<Extract<ExternalSignInMode, 'signin' | 'signup'>>('signin');

  protected readonly providers = this.registry.enabledProviders();
  protected readonly isSubmitting = signal(false);

  protected handleIdToken(provider: ExternalIdentityProvider, idToken: string): void {
    if (this.isSubmitting()) {
      return;
    }

    this.isSubmitting.set(true);
    this.authService
      .loginWithExternalProvider(provider, idToken)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (session) => {
          this.isSubmitting.set(false);
          if (session.isNewAccount) {
            this.feedback.info(
              this.i18n.translateUi('authExternalAccountCreated', { login: session.user.login }),
            );
          } else {
            this.feedback.success(this.i18n.translateUi('authLoginSuccess'));
          }
          void this.autosave.syncOnSessionStarted();
          void this.profileState.prefetchOnLoginAsync();
          void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
        },
        error: () => {
          this.isSubmitting.set(false);
        },
      });
  }
}
