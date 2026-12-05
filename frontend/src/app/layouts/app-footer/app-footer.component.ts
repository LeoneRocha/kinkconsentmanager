import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../../core/routes';
import { AuthService } from '../../core/services';
import { SchemaTranslatePipe } from '../../shared/pipes';
import { SHELL_FOOTER_COLUMNS, ShellFooterColumn } from '../shell-footer.config';
import { isShellNavVisible } from '../shell-nav.config';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, SchemaTranslatePipe],
  templateUrl: './app-footer.component.html',
  styleUrl: './app-footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppFooterComponent {
  private readonly auth = inject(AuthService);

  readonly appName = input<string>(environment.appName);
  readonly appVersion = input<string>(environment.version);
  readonly buildDate = input<string>(environment.buildDate);
  readonly currentYear = input<number>(new Date().getFullYear());

  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;

  protected readonly isAuthenticated = computed<boolean>(() => this.auth.user() !== null);

  protected readonly footerColumns = computed<readonly ShellFooterColumn[]>(() => {
    const authenticated = this.isAuthenticated();
    return SHELL_FOOTER_COLUMNS.map((column) => ({
      ...column,
      links: column.links.filter((link) => isShellNavVisible(link, authenticated)),
    })).filter((column) => column.links.length > 0);
  });
}
