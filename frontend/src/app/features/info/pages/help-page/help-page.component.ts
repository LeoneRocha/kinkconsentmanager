import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';

export interface InfoSectionItem {
  readonly id: string;
  readonly icon: string;
  readonly titleKey: string;
  readonly bodyKey: string;
  readonly itemKeys?: readonly string[];
}

@Component({
  selector: 'app-help-page',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './help-page.component.html',
  styleUrl: './help-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpPageComponent {
  private readonly i18n = inject(I18nService);

  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly contactRoute = APP_ROUTE_COMMANDS.contact;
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
      id: 'social',
      icon: 'fa-solid fa-right-to-bracket',
      titleKey: 'helpSecSocialTitle',
      bodyKey: 'helpSecSocialBody',
    },
    {
      id: 'recovery',
      icon: 'fa-solid fa-key',
      titleKey: 'helpSecRecoveryTitle',
      bodyKey: 'helpSecRecoveryBody',
    },
    {
      id: 'profile',
      icon: 'fa-solid fa-id-card',
      titleKey: 'helpSecProfileTitle',
      bodyKey: 'helpSecProfileBody',
    },
    {
      id: 'share',
      icon: 'fa-solid fa-share-nodes',
      titleKey: 'helpSecShareTitle',
      bodyKey: 'helpSecShareBody',
    },
    {
      id: 'delete',
      icon: 'fa-solid fa-trash',
      titleKey: 'helpSecDeleteTitle',
      bodyKey: 'helpSecDeleteBody',
    },
    {
      id: 'a11y',
      icon: 'fa-solid fa-universal-access',
      titleKey: 'helpSecA11yTitle',
      bodyKey: 'helpSecA11yBody',
    },
  ];

  protected speechForKeys(titleKey: string, bodyKey: string, itemKeys?: readonly string[]): string {
    const items = (itemKeys ?? []).map((key) => this.i18n.translateUi(key));
    return joinSpeechParts(
      this.i18n.translateUi(titleKey),
      this.i18n.translateUi(bodyKey),
      ...items,
    );
  }

  protected speechForHeader(): string {
    return joinSpeechParts(
      this.i18n.translateUi('helpPageTitle'),
      this.i18n.translateUi('helpPageSubtitle'),
    );
  }

  protected speechForContact(): string {
    return joinSpeechParts(
      this.i18n.translateUi('helpSecContactTitle'),
      this.i18n.translateUi('helpSecContactBody'),
      this.i18n.translateUi('helpSecContactFormCta'),
      this.supportEmail,
    );
  }

  protected speechForSection(section: InfoSectionItem): string {
    return this.speechForKeys(section.titleKey, section.bodyKey, section.itemKeys);
  }
}
