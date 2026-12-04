import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { InfoSectionItem } from '../help-page';

@Component({
  selector: 'app-terms-page',
  imports: [RouterLink, SchemaTranslatePipe],
  templateUrl: './terms-page.component.html',
  styleUrl: './terms-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsPageComponent {
  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;
  protected readonly helpRoute = APP_ROUTE_COMMANDS.help;
  protected readonly supportEmail = environment.supportEmail;
  protected readonly supportMailto = `mailto:${environment.supportEmail}`;

  protected readonly sections: readonly InfoSectionItem[] = [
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
}
