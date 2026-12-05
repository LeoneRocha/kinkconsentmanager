/**
 * “How it works” steps. Append entries + i18n keys to extend the list.
 */
export interface LandingStepDef {
  readonly id: string;
  readonly num: number;
  readonly titleKey: string;
  readonly bodyKey: string;
}

export const LANDING_STEPS: readonly LandingStepDef[] = [
  {
    id: 'open',
    num: 1,
    titleKey: 'landingStep1Title',
    bodyKey: 'landingStep1Body',
  },
  {
    id: 'mark',
    num: 2,
    titleKey: 'landingStep2Title',
    bodyKey: 'landingStep2Body',
  },
  {
    id: 'share',
    num: 3,
    titleKey: 'landingStep3Title',
    bodyKey: 'landingStep3Body',
  },
] as const;
