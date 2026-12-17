import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../../core/routes';
import { AuthService, BrandCampaignService } from '../../core/services';
import { DevilFigureComponent } from '../../shared/components/app-loading/devil-figure';
import { TapTooltipDirective } from '../../shared/directives';
import { SchemaTranslatePipe } from '../../shared/pipes';
import {
  isShellFooterLinkVisible,
  SHELL_FOOTER_COLUMNS,
  ShellFooterColumn,
} from '../shell-footer.config';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, SchemaTranslatePipe, DevilFigureComponent, TapTooltipDirective],
  templateUrl: './app-footer.component.html',
  styleUrl: './app-footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppFooterComponent {
  private readonly auth = inject(AuthService);
  protected readonly campaignText = inject(BrandCampaignService).campaignText;

  readonly appName = input<string>(environment.appName);
  readonly appVersion = input<string>(environment.version);
  readonly buildDate = input<string>(environment.buildDate);
  readonly currentYear = input<number>(new Date().getFullYear());

  protected readonly homeRoute = APP_ROUTE_COMMANDS.landing;

  protected readonly isAuthenticated = computed<boolean>(() => this.auth.user() !== null);

  protected readonly footerColumns = computed<readonly ShellFooterColumn[]>(() => {
    const authenticated = this.isAuthenticated();
    return SHELL_FOOTER_COLUMNS.map((column) => ({
      ...column,
      links: column.links.filter((link) => isShellFooterLinkVisible(link, authenticated)),
    })).filter((column) => column.links.length > 0);
  });
}
