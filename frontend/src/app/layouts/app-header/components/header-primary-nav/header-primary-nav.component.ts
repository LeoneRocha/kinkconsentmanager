import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import {
  isShellNavVisible,
  SHELL_HEADER_CTAS,
  SHELL_PRIMARY_NAV,
  ShellNavItem,
} from '../../../shell-nav.config';

/**
 * Primary shell navigation links and/or guest CTAs.
 * Desktop: place two instances (links center, CTAs right). Mobile: one instance with both.
 */
@Component({
  selector: 'app-header-primary-nav',
  imports: [RouterLink, RouterLinkActive, SchemaTranslatePipe],
  templateUrl: './header-primary-nav.component.html',
  styleUrl: './header-primary-nav.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderPrimaryNavComponent {
  readonly isAuthenticated = input<boolean>(false);
  readonly mobile = input<boolean>(false);
  readonly showLinks = input<boolean>(true);
  readonly showCtas = input<boolean>(true);

  readonly navigated = output<void>();

  protected readonly primaryLinks = computed<readonly ShellNavItem[]>(() => {
    if (!this.showLinks()) {
      return [];
    }
    return SHELL_PRIMARY_NAV.filter((item) => isShellNavVisible(item, this.isAuthenticated()));
  });

  protected readonly ctaItems = computed<readonly ShellNavItem[]>(() => {
    if (!this.showCtas()) {
      return [];
    }
    return SHELL_HEADER_CTAS.filter((item) => isShellNavVisible(item, this.isAuthenticated()));
  });

  protected onNavigate(): void {
    this.navigated.emit();
  }
}
