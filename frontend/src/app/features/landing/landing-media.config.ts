/**
 * Image slots for the landing page.
 * Swap files under `src/assets/landing/` and update paths here (see README.md).
 */
export const LANDING_MEDIA = {
  hero: '/assets/landing/hero.svg',
  problem: '/assets/landing/problem.svg',
  featurePrivacy: '/assets/landing/feature-privacy.svg',
} as const;

export type LandingMediaSlot = keyof typeof LANDING_MEDIA;
