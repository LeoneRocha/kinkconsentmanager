import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatTooltipModule } from '@angular/material/tooltip';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

interface InfoMenuItem {
  readonly id: 'about' | 'help' | 'contact' | 'privacy' | 'terms';
  readonly labelKey: string;
  readonly icon: string;
  readonly route: readonly string[];
  readonly testId: string;
}

/**
 * Single topbar icon that opens Sobre / Ajuda / Contato / Privacidade / Termos.
 */
@Component({
  selector: 'app-header-info-menu',
  imports: [RouterLink, MatTooltipModule, SchemaTranslatePipe],
  templateUrl: './header-info-menu.component.html',
  styleUrl: './header-info-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderInfoMenuComponent {
  readonly isOpen = input<boolean>(false);
  readonly toggleRequested = output<void>();
  readonly closed = output<void>();

  protected readonly items: readonly InfoMenuItem[] = [
    {
      id: 'about',
      labelKey: 'footerAboutLink',
      icon: 'fa-heart',
      route: APP_ROUTE_COMMANDS.about,
      testId: 'header-info-about',
    },
    {
      id: 'help',
      labelKey: 'footerHelpLink',
      icon: 'fa-circle-question',
      route: APP_ROUTE_COMMANDS.help,
      testId: 'header-info-help',
    },
    {
      id: 'contact',
      labelKey: 'footerContactLink',
      icon: 'fa-envelope',
      route: APP_ROUTE_COMMANDS.contact,
      testId: 'header-info-contact',
    },
    {
      id: 'privacy',
      labelKey: 'footerPrivacyLink',
      icon: 'fa-shield-halved',
      route: APP_ROUTE_COMMANDS.privacy,
      testId: 'header-info-privacy',
    },
    {
      id: 'terms',
      labelKey: 'footerTermsLink',
      icon: 'fa-file-contract',
      route: APP_ROUTE_COMMANDS.terms,
      testId: 'header-info-terms',
    },
  ];

  protected onNavigate(): void {
    this.closed.emit();
  }
}
