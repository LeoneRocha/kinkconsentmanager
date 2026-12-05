import { LandingMediaSlot } from './landing-media.config';

/**
 * Feature rows under the story carousel.
 * Append an entry + i18n keys to extend without rewriting the features template.
 */
export interface LandingFeatureRowDef {
  readonly id: string;
  readonly titleKey: string;
  readonly taglineKey: string;
  readonly bodyKey: string;
  readonly speakTestId: string;
  readonly media?: LandingMediaSlot;
  /** Decorative panel label when there is no image slot. */
  readonly panelKey?: string;
  readonly flip?: boolean;
}

export const LANDING_FEATURE_ROWS: readonly LandingFeatureRowDef[] = [
  {
    id: 'limits',
    titleKey: 'landingFeatureLimitsTitle',
    taglineKey: 'landingFeatureLimitsTagline',
    bodyKey: 'landingFeatureLimitsBody',
    speakTestId: 'landing-read-feature-limits',
    media: 'problem',
  },
  {
    id: 'privacy',
    titleKey: 'landingFeaturePrivacyTitle',
    taglineKey: 'landingFeaturePrivacyTagline',
    bodyKey: 'landingFeaturePrivacyBody',
    speakTestId: 'landing-read-feature-privacy',
    media: 'featurePrivacy',
    flip: true,
  },
  {
    id: 'export',
    titleKey: 'landingFeatureExportTitle',
    taglineKey: 'landingFeatureExportTagline',
    bodyKey: 'landingFeatureExportBody',
    speakTestId: 'landing-read-feature-export',
    panelKey: 'landingFeatureExportPanel',
  },
  {
    id: 'modes',
    titleKey: 'landingFeatureModesTitle',
    taglineKey: 'landingFeatureModesTagline',
    bodyKey: 'landingFeatureModesBody',
    speakTestId: 'landing-read-feature-modes',
    media: 'hero',
    flip: true,
  },
  {
    id: 'negotiate',
    titleKey: 'landingFeatureNegotiateTitle',
    taglineKey: 'landingFeatureNegotiateTagline',
    bodyKey: 'landingFeatureNegotiateBody',
    speakTestId: 'landing-read-feature-negotiate',
    panelKey: 'landingFeatureNegotiatePanel',
  },
] as const;
