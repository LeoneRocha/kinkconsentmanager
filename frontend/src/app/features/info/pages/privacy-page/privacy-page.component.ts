import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { InfoSectionItem } from '../help-page';
import { joinInfoSpeechParts } from '../info-page-speech.util';

@Component({
  selector: 'app-privacy-page',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './privacy-page.component.html',
  styleUrl: './privacy-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyPageComponent {
  private readonly i18n = inject(I18nService);

  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly helpRoute = APP_ROUTE_COMMANDS.help;
  protected readonly termsRoute = APP_ROUTE_COMMANDS.terms;
  protected readonly supportEmail = environment.supportEmail;
  protected readonly supportMailto = `mailto:${this.supportEmail}`;

  protected speechForKeys(titleKey: string, bodyKey: string, itemKeys?: readonly string[]): string {
    const items = (itemKeys ?? []).map((key) => this.i18n.translateUi(key));
    return joinInfoSpeechParts(
      this.i18n.translateUi(titleKey),
      this.i18n.translateUi(bodyKey),
      ...items,
    );
  }

  protected speechForHeader(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('privacyPageTitle'),
      this.i18n.translateUi('privacyPageSubtitle'),
      this.i18n.translateUi('privacyLastUpdated'),
    );
  }

  protected speechForSummary(): string {
    return this.speechForKeys('privacySummaryTitle', 'privacySummaryBody');
  }

  protected speechForContact(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('privacySecContactTitle'),
      this.i18n.translateUi('privacySecContactBody'),
      this.supportEmail,
    );
  }

  protected speechForSection(section: InfoSectionItem): string {
    return this.speechForKeys(section.titleKey, section.bodyKey, section.itemKeys);
  }

  protected readonly sections: readonly InfoSectionItem[] = [
    {
      id: 'about',
      icon: 'fa-solid fa-building',
      titleKey: 'privacySecAboutTitle',
      bodyKey: 'privacySecAboutBody',
    },
    {
      id: 'modes',
      icon: 'fa-solid fa-laptop-file',
      titleKey: 'privacySecModesTitle',
      bodyKey: 'privacySecModesBody',
      itemKeys: [
        'privacySecModesItemLocal',
        'privacySecModesItemCloud',
        'privacySecModesItemShare',
      ],
    },
    {
      id: 'collect',
      icon: 'fa-solid fa-database',
      titleKey: 'privacySecCollectTitle',
      bodyKey: 'privacySecCollectBody',
      itemKeys: [
        'privacySecCollectItemAccount',
        'privacySecCollectItemTermsRecord',
        'privacySecCollectItemContent',
        'privacySecCollectItemTechnical',
        'privacySecCollectItemSupport',
        'privacySecCollectItemNotAsked',
      ],
    },
    {
      id: 'sensitive',
      icon: 'fa-solid fa-heart-circle-check',
      titleKey: 'privacySecSensitiveTitle',
      bodyKey: 'privacySecSensitiveBody',
    },
    {
      id: 'not-collect',
      icon: 'fa-solid fa-user-shield',
      titleKey: 'privacySecNotCollectTitle',
      bodyKey: 'privacySecNotCollectBody',
      itemKeys: [
        'privacySecNotCollectItemAge',
        'privacySecNotCollectItemNoSale',
        'privacySecNotCollectItemNoAds',
        'privacySecNotCollectItemNoAi',
        'privacySecNotCollectItemNoProfiling',
      ],
    },
    {
      id: 'usage',
      icon: 'fa-solid fa-gears',
      titleKey: 'privacySecUsageTitle',
      bodyKey: 'privacySecUsageBody',
      itemKeys: [
        'privacySecUsageItemService',
        'privacySecUsageItemAuth',
        'privacySecUsageItemSecurity',
        'privacySecUsageItemImprovement',
      ],
    },
    {
      id: 'sharing',
      icon: 'fa-solid fa-share-nodes',
      titleKey: 'privacySecSharingTitle',
      bodyKey: 'privacySecSharingBody',
      itemKeys: [
        'privacySecSharingItemProviders',
        'privacySecSharingItemPartners',
        'privacySecSharingItemTransitions',
      ],
    },
    {
      id: 'security',
      icon: 'fa-solid fa-lock',
      titleKey: 'privacySecSecurityTitle',
      bodyKey: 'privacySecSecurityBody',
      itemKeys: [
        'privacySecSecurityItemTransit',
        'privacySecSecurityItemEncryption',
        'privacySecSecurityItemPasswords',
        'privacySecSecurityItemSessions',
        'privacySecSecurityItemBreach',
      ],
    },
    {
      id: 'cookies',
      icon: 'fa-solid fa-cookie-bite',
      titleKey: 'privacySecCookiesTitle',
      bodyKey: 'privacySecCookiesBody',
    },
    {
      id: 'control',
      icon: 'fa-solid fa-sliders',
      titleKey: 'privacySecControlTitle',
      bodyKey: 'privacySecControlBody',
      itemKeys: [
        'privacySecControlItemLocal',
        'privacySecControlItemCloud',
        'privacySecControlItemShare',
        'privacySecControlItemLogs',
        'privacySecControlItemExport',
        'privacySecControlItemDelete',
      ],
    },
    {
      id: 'legal',
      icon: 'fa-solid fa-scale-balanced',
      titleKey: 'privacySecLegalTitle',
      bodyKey: 'privacySecLegalBody',
      itemKeys: [
        'privacySecLegalItemRights',
        'privacySecLegalItemTransfers',
        'privacySecLegalItemRequests',
        'privacySecLegalItemChanges',
      ],
    },
  ];
}
