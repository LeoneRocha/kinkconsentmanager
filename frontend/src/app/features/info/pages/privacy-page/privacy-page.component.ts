import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { InfoSectionItem } from '../help-page';

@Component({
  selector: 'app-privacy-page',
  imports: [RouterLink, SchemaTranslatePipe],
  templateUrl: './privacy-page.component.html',
  styleUrl: './privacy-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyPageComponent {
  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly helpRoute = APP_ROUTE_COMMANDS.help;

  protected readonly sections: readonly InfoSectionItem[] = [
    {
      id: 'modes',
      icon: 'fa-solid fa-laptop-file',
      titleKey: 'privacySecModesTitle',
      bodyKey: 'privacySecModesBody',
    },
    {
      id: 'collect',
      icon: 'fa-solid fa-database',
      titleKey: 'privacySecCollectTitle',
      bodyKey: 'privacySecCollectBody',
    },
    {
      id: 'not-collect',
      icon: 'fa-solid fa-user-shield',
      titleKey: 'privacySecNotCollectTitle',
      bodyKey: 'privacySecNotCollectBody',
    },
    {
      id: 'security',
      icon: 'fa-solid fa-lock',
      titleKey: 'privacySecSecurityTitle',
      bodyKey: 'privacySecSecurityBody',
    },
    {
      id: 'control',
      icon: 'fa-solid fa-sliders',
      titleKey: 'privacySecControlTitle',
      bodyKey: 'privacySecControlBody',
    },
    {
      id: 'legal',
      icon: 'fa-solid fa-scale-balanced',
      titleKey: 'privacySecLegalTitle',
      bodyKey: 'privacySecLegalBody',
    },
  ];
}
