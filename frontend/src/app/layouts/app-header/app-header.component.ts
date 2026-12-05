import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../core/routes';
import { AuthService } from '../../core/services';
import { SchemaTranslatePipe } from '../../shared/pipes';
import { HeaderPrimaryNavComponent, HeaderUtilitiesComponent } from './components';

@Component({
  selector: 'app-header',
  imports: [
    RouterLink,
    SchemaTranslatePipe,
    HeaderUtilitiesComponent,
    HeaderPrimaryNavComponent,
  ],
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly utilities = viewChild(HeaderUtilitiesComponent);

  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly mobileNavOpen = signal(false);

  protected readonly isAuthenticated = computed<boolean>(() => this.auth.user() !== null);

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.mobileNavOpen()) {
      this.closeMobileNav();
    }
  }

  protected toggleMobileNav(): void {
    this.mobileNavOpen.update((open) => !open);
    if (this.mobileNavOpen()) {
      this.utilities()?.closePopovers();
    }
  }

  protected closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  protected onNavigateToDashboard(event: MouseEvent): void {
    this.utilities()?.closePopovers();
    this.closeMobileNav();
    if (
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault();
      void this.router.navigate(this.dashboardRoute);
    }
  }
}
