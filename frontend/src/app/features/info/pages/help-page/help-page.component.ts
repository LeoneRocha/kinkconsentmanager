import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

export interface InfoSectionItem {
  readonly id: string;
  readonly icon: string;
  readonly titleKey: string;
  readonly bodyKey: string;
  readonly itemKeys?: readonly string[];
}

@Component({
  selector: 'app-help-page',
  imports: [RouterLink, SchemaTranslatePipe],
  templateUrl: './help-page.component.html',
  styleUrl: './help-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpPageComponent {
  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;
  protected readonly termsRoute = APP_ROUTE_COMMANDS.terms;
  protected readonly supportEmail = environment.supportEmail;
  protected readonly supportMailto = `mailto:${environment.supportEmail}`;

  protected readonly sections: readonly InfoSectionItem[] = [
    {
      id: 'fill',
      icon: 'fa-solid fa-clipboard-list',
      titleKey: 'helpSecFillTitle',
      bodyKey: 'helpSecFillBody',
    },
    {
      id: 'account',
      icon: 'fa-solid fa-cloud-arrow-up',
      titleKey: 'helpSecAccountTitle',
      bodyKey: 'helpSecAccountBody',
    },
    {
      id: 'recovery',
      icon: 'fa-solid fa-key',
      titleKey: 'helpSecRecoveryTitle',
      bodyKey: 'helpSecRecoveryBody',
    },
    {
      id: 'share',
      icon: 'fa-solid fa-share-nodes',
      titleKey: 'helpSecShareTitle',
      bodyKey: 'helpSecShareBody',
    },
    {
      id: 'a11y',
      icon: 'fa-solid fa-universal-access',
      titleKey: 'helpSecA11yTitle',
      bodyKey: 'helpSecA11yBody',
    },
  ];
}
