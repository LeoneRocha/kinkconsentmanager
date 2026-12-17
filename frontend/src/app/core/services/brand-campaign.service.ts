import { computed, inject, Injectable } from '@angular/core';
import {
  BRAND_CAMPAIGN_KEY_PREFIX,
  BRAND_CAMPAIGN_TEXT_SEPARATOR,
  resolveBrandCampaignKeys,
} from './brand-campaign.config';
import { I18nService } from './i18n.service';
import { LOADING_TAGLINE_CLOCK } from './loading-tagline.service';

/** Texto da campanha do dia (tooltip do ícone da marca), vindo das chaves `brandCampaign*` do i18n. */
@Injectable({ providedIn: 'root' })
export class BrandCampaignService {
  private readonly i18n = inject(I18nService);
  private readonly clock = inject(LOADING_TAGLINE_CLOCK);

  /** Textos das campanhas vigentes unidos por quebra de linha, ou `null` quando não há campanha. */
  readonly campaignText = computed<string | null>(() => {
    const keys = resolveBrandCampaignKeys(
      this.clock(),
      this.i18n.uiKeysMatching(BRAND_CAMPAIGN_KEY_PREFIX),
    );
    if (keys.length === 0) {
      return null;
    }
    return keys.map((key) => this.i18n.translateUi(key)).join(BRAND_CAMPAIGN_TEXT_SEPARATOR);
  });
}
