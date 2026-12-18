import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { I18nService } from '../../../core/services/i18n.service';
import { SchemaTranslatePipe } from '../../pipes/schema-translate.pipe';
import { ReadAloudButtonComponent } from '../read-aloud-button';

export interface TermsSectionItem {
  readonly id: string;
  readonly icon: string;
  readonly titleKey: string;
  readonly bodyKey: string;
  readonly itemKeys?: readonly string[];
}

function joinSpeechParts(...parts: Array<string | null | undefined>): string {
  return parts
    .map((part) => part?.replace(/\s+/g, ' ').trim().replace(/\.+$/, '') ?? '')
    .filter((part) => part.length > 0)
    .join('. ');
}

/**
 * Componente reutilizável com o conteúdo estruturado dos Termos de Uso.
 * Pode ser exibido na página `/terms` ou embutido (`embedded = true`) em modais/popups.
 */
@Component({
  selector: 'app-terms-content',
  imports: [SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './terms-content.component.html',
  styleUrl: './terms-content.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsContentComponent {
  private readonly i18n = inject(I18nService);

  readonly embedded = input<boolean>(false);

  protected readonly supportEmail = environment.supportEmail;
  protected readonly supportMailto = `mailto:${environment.supportEmail}`;

  protected readonly sections: readonly TermsSectionItem[] = [
    {
      id: 'eligibility',
      icon: 'fa-solid fa-id-card',
      titleKey: 'termsSecEligibilityTitle',
      bodyKey: 'termsSecEligibilityBody',
      itemKeys: [
        'termsSecEligibilityItemAcceptance',
        'termsSecEligibilityItemAge',
        'termsSecEligibilityItemCapacity',
      ],
    },
    {
      id: 'service',
      icon: 'fa-solid fa-handshake-angle',
      titleKey: 'termsSecServiceTitle',
      bodyKey: 'termsSecServiceBody',
      itemKeys: [
        'termsSecServiceItemPurpose',
        'termsSecServiceItemNotAdvice',
        'termsSecServiceItemConsent',
      ],
    },
    {
      id: 'account',
      icon: 'fa-solid fa-user-lock',
      titleKey: 'termsSecAccountTitle',
      bodyKey: 'termsSecAccountBody',
      itemKeys: [
        'termsSecAccountItemOptional',
        'termsSecAccountItemSecurity',
        'termsSecAccountItemNickname',
      ],
    },
    {
      id: 'conduct',
      icon: 'fa-solid fa-ban',
      titleKey: 'termsSecConductTitle',
      bodyKey: 'termsSecConductBody',
      itemKeys: [
        'termsSecConductItemMinors',
        'termsSecConductItemPrivacy',
        'termsSecConductItemAbuse',
        'termsSecConductItemIllegal',
      ],
    },
    {
      id: 'content',
      icon: 'fa-solid fa-copyright',
      titleKey: 'termsSecContentTitle',
      bodyKey: 'termsSecContentBody',
      itemKeys: [
        'termsSecContentItemOwnership',
        'termsSecContentItemSharing',
        'termsSecContentItemIp',
      ],
    },
    {
      id: 'availability',
      icon: 'fa-solid fa-power-off',
      titleKey: 'termsSecAvailabilityTitle',
      bodyKey: 'termsSecAvailabilityBody',
      itemKeys: [
        'termsSecAvailabilityItemAsIs',
        'termsSecAvailabilityItemUserTermination',
        'termsSecAvailabilityItemEnforcement',
      ],
    },
    {
      id: 'liability',
      icon: 'fa-solid fa-scale-balanced',
      titleKey: 'termsSecLiabilityTitle',
      bodyKey: 'termsSecLiabilityBody',
      itemKeys: ['termsSecLiabilityItemWarranties', 'termsSecLiabilityItemResponsibility'],
    },
    {
      id: 'changes',
      icon: 'fa-solid fa-file-pen',
      titleKey: 'termsSecChangesTitle',
      bodyKey: 'termsSecChangesBody',
    },
  ];

  protected speechForHeader(): string {
    return joinSpeechParts(
      this.i18n.translateUi('termsPageTitle'),
      this.i18n.translateUi('termsPageSubtitle'),
    );
  }

  protected speechForSummary(): string {
    return this.speechForKeys('termsSummaryTitle', 'termsSummaryBody', [
      'termsSensitiveDataNotice',
    ]);
  }

  protected speechForContact(): string {
    return joinSpeechParts(
      this.i18n.translateUi('termsSecContactTitle'),
      this.i18n.translateUi('termsSecContactBody'),
      this.supportEmail,
    );
  }

  protected speechForSection(section: TermsSectionItem): string {
    return this.speechForKeys(section.titleKey, section.bodyKey, section.itemKeys);
  }

  private speechForKeys(titleKey: string, bodyKey: string, itemKeys?: readonly string[]): string {
    const items = (itemKeys ?? []).map((key) => this.i18n.translateUi(key));
    return joinSpeechParts(
      this.i18n.translateUi(titleKey),
      this.i18n.translateUi(bodyKey),
      ...items,
    );
  }
}
