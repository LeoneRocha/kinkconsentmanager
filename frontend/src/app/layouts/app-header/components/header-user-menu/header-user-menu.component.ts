import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatTooltipModule } from '@angular/material/tooltip';
import { take } from 'rxjs';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AuthService,
  ChecklistSessionService,
  I18nService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Isolated authenticated user icon button, account summary popover, and sign-out action.
 */
@Component({
  selector: 'app-header-user-menu',
  imports: [MatTooltipModule, RouterLink, SchemaTranslatePipe],
  templateUrl: './header-user-menu.component.html',
  styleUrl: './header-user-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderUserMenuComponent {
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);
  protected readonly profileState = inject(UserProfileStateService);
  private readonly checklistSession = inject(ChecklistSessionService);
  private readonly i18n = inject(I18nService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly router = inject(Router);

  protected readonly profileRoute = APP_ROUTE_COMMANDS.profile;

  readonly isOpen = input<boolean>(false);
  readonly toggleRequested = output<void>();
  readonly closed = output<void>();

  protected onLogout(): void {
    this.closed.emit();
    // Sem `takeUntilDestroyed`: destruir o menu não pode cancelar a saída nem a limpeza dos caches.
    this.auth
      .logout()
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.checklistSession.clearSessionCaches();
          this.feedback.info(this.i18n.translateUi('authLogoutSuccess'));
          if (!this.destroyRef.destroyed) {
            void this.router.navigate([...APP_ROUTE_COMMANDS.landing], { replaceUrl: true });
          }
        },
      });
  }
}
