import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AuthUser } from '../../../../core/models';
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
  imports: [SchemaTranslatePipe],
  templateUrl: './cloud-benefits-banner.component.html',
  styleUrl: './cloud-benefits-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CloudBenefitsBannerComponent {
  readonly user = input<AuthUser | null>(null);
  readonly isLoggingOut = input<boolean>(false);
  readonly benefits = input<readonly CloudBenefitItem[]>(DEFAULT_CLOUD_BENEFITS);

  readonly advanceRequested = output<void>();
  readonly logoutRequested = output<void>();

  protected readonly isBenefitsExpanded = signal<boolean>(false);

  protected readonly userInitial = computed<string>(() => {
    const current = this.user();
    if (!current) {
      return '';
    }
    const source = current.login.trim();
    return source ? source.charAt(0).toUpperCase() : '?';
  });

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
}
