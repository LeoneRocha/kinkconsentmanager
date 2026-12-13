import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { ExternalIdentityRegistry } from '../../../../core/external-identity';
import {
  ExternalAuthUxMode,
  ExternalIdentityProvider,
  ExternalSignInMode,
} from '../../../../core/models';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AuthService,
  ChecklistAutosaveService,
  I18nService,
  StorageService,
  TermsAcceptanceModalService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { ExternalSignInButtonComponent } from '../../../../shared/components/external-sign-in-button';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

export const EXTERNAL_UX_MODE_STORAGE_KEY = 'kcm_external_ux_mode_v1';

/**
 * Bloco "ou continuar com" das páginas de login/cadastro: botão por provedor habilitado, seletor
 * de modo (mesma aba por padrão, com opção popup no dropdown) e aviso de privacidade.
 * Oculto quando nenhum provedor está configurado.
 */
@Component({
  selector: 'app-auth-external-section',
  imports: [ExternalSignInButtonComponent, SchemaTranslatePipe],
  templateUrl: './auth-external-section.component.html',
  styleUrl: './auth-external-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthExternalSectionComponent {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly registry = inject(ExternalIdentityRegistry);
  private readonly authService = inject(AuthService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly profileState = inject(UserProfileStateService);
  private readonly termsModal = inject(TermsAcceptanceModalService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = input<Extract<ExternalSignInMode, 'signin' | 'signup'>>('signin');

  protected readonly providers = this.registry.enabledProviders();
  protected readonly isSubmitting = signal(false);
  protected readonly uxMode = signal<ExternalAuthUxMode>(this.readSavedUxMode());
  protected readonly modeMenuOpen = signal(false);

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.modeMenuOpen()) {
      return;
    }

    const target = event.target as Node | null;
    if (target && !this.elementRef.nativeElement.contains(target)) {
      this.modeMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.modeMenuOpen.set(false);
  }

  protected toggleModeMenu(event: Event): void {
    event.stopPropagation();
    if (this.isSubmitting()) {
      return;
    }
    this.modeMenuOpen.update((open) => !open);
  }

  protected selectUxMode(nextMode: ExternalAuthUxMode): void {
    this.uxMode.set(nextMode);
    this.storage.setLocal(EXTERNAL_UX_MODE_STORAGE_KEY, nextMode);
    this.modeMenuOpen.set(false);
  }

  protected handleIdToken(provider: ExternalIdentityProvider, idToken: string): void {
    if (this.isSubmitting()) {
      return;
    }

    this.modeMenuOpen.set(false);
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
          this.termsModal.handlePostLoginTerms(session.user.hasAcceptedCurrentTerms, () => {
            void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
            void this.autosave.syncOnSessionStarted();
            void this.profileState.prefetchOnLoginAsync();
          });
        },
        error: () => {
          this.isSubmitting.set(false);
        },
      });
  }

  private readSavedUxMode(): ExternalAuthUxMode {
    const saved = this.storage.getLocal<string>(EXTERNAL_UX_MODE_STORAGE_KEY);
    return saved === 'popup' ? 'popup' : 'redirect';
  }
}
