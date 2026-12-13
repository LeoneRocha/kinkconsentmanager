import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AuthUser } from '../../../../core/models';
import { I18nService, UserProfileStateService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

export type CloudBenefitStatus = 'available' | 'comingSoon';

export interface CloudBenefitItem {
  readonly id: string;
  readonly icon: string;
  readonly labelKey: string;
  readonly status: CloudBenefitStatus;
}

export const DEFAULT_CLOUD_BENEFITS: readonly CloudBenefitItem[] = [
  {
    id: 'cloud-save',
    icon: 'fa-solid fa-cloud',
    labelKey: 'authBenefitCloudSave',
    status: 'available',
  },
  {
    id: 'share',
    icon: 'fa-solid fa-share-nodes',
    labelKey: 'authBenefitShare',
    status: 'available',
  },
  {
    id: 'custom-checklist',
    icon: 'fa-solid fa-sliders',
    labelKey: 'authBenefitCustomChecklist',
    status: 'comingSoon',
  },
  {
    id: 'custom-contracts',
    icon: 'fa-solid fa-file-signature',
    labelKey: 'authBenefitCustomContracts',
    status: 'comingSoon',
  },
];

/**
 * Cartão desacoplado de apresentação dos benefícios em nuvem e estado da sessão autenticada.
 */
@Component({
  selector: 'app-cloud-benefits-banner',
  imports: [SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './cloud-benefits-banner.component.html',
  styleUrl: './cloud-benefits-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CloudBenefitsBannerComponent {
  private readonly i18n = inject(I18nService);
  private readonly profileState = inject(UserProfileStateService);

  readonly user = input<AuthUser | null>(null);
  readonly isLoggingOut = input<boolean>(false);
  readonly benefits = input<readonly CloudBenefitItem[]>(DEFAULT_CLOUD_BENEFITS);

  readonly advanceRequested = output<void>();
  readonly logoutRequested = output<void>();

  protected readonly isBenefitsExpanded = signal<boolean>(false);

  protected readonly publicDisplayName = computed(() => {
    const current = this.user();
    if (!current) {
      return '';
    }
    const nick = this.profileState.displayName()?.trim();
    if (nick) {
      return nick;
    }
    return current.login.trim();
  });

  protected readonly userInitial = computed<string>(() => {
    const source = this.publicDisplayName().trim();
    return source ? source.charAt(0).toUpperCase() : '?';
  });

  protected speechForPromo(): string {
    this.i18n.currentLang();
    const benefitLabels = this.benefits().map((benefit) => this.i18n.translateUi(benefit.labelKey));
    return this.joinSpeech(
      this.i18n.translateUi('authCloudTitle'),
      this.i18n.translateUi('authCloudSubtitle'),
      this.i18n.translateUi('authBenefitsToggleLabel'),
      ...benefitLabels,
    );
  }

  protected speechForConnected(): string {
    this.i18n.currentLang();
    const name = this.publicDisplayName().trim();
    return this.joinSpeech(
      this.i18n.translateUi('authWelcomeBack'),
      name,
      this.i18n.translateUi('authCloudSignedInDesc'),
    );
  }

  protected speechForBenefit(benefit: CloudBenefitItem): string {
    this.i18n.currentLang();
    const statusKey = benefit.status === 'available' ? 'authAvailableBadge' : 'authComingSoonBadge';
    return this.joinSpeech(
      this.i18n.translateUi(benefit.labelKey),
      this.i18n.translateUi(statusKey),
    );
  }

  protected toggleBenefits(): void {
    this.isBenefitsExpanded.update((expanded) => !expanded);
  }

  protected onAdvanceClick(): void {
    this.advanceRequested.emit();
  }

  protected onLogoutClick(): void {
    if (!this.isLoggingOut()) {
      this.logoutRequested.emit();
    }
  }

  private joinSpeech(...parts: Array<string | null | undefined>): string {
    return parts
      .map((part) => part?.replace(/\s+/g, ' ').trim() ?? '')
      .filter((part) => part.length > 0)
      .join('. ');
  }
}
