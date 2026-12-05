import { LandingMediaSlot } from './landing-media.config';

/**
 * Declarative middle-band story slides for the landing page.
 * Add a new object here + matching i18n keys under `pages/landing/{locale}.json`
 * to extend the carousel without touching the template layout.
 */
export interface LandingStorySlideDef {
  readonly id: string;
  /** Media slot from `LANDING_MEDIA` (reuse or add a new asset path there). */
  readonly media: LandingMediaSlot;
  readonly kickerKey: string;
  readonly headlineKey: string;
  readonly bodyKey: string;
  readonly quoteKey?: string;
  readonly quoteFootKey?: string;
  readonly bridgeKey?: string;
}

/**
 * Ordered story slides. Keep `problem` first — it holds the preferred messaging.
 * Tip: append new slides at the end; i18n keys should follow `landingStory<Id><Field>`.
 */
export const LANDING_STORY_SLIDES: readonly LandingStorySlideDef[] = [
  {
    id: 'problem',
    media: 'problem',
    kickerKey: 'landingStoryProblemKicker',
    headlineKey: 'landingStoryProblemHeadline',
    bodyKey: 'landingStoryProblemBody',
    quoteKey: 'landingStoryProblemQuote',
    quoteFootKey: 'landingStoryProblemQuoteFoot',
    bridgeKey: 'landingStoryProblemBridge',
  },
  {
    id: 'structure',
    media: 'hero',
    kickerKey: 'landingStoryStructureKicker',
    headlineKey: 'landingStoryStructureHeadline',
    bodyKey: 'landingStoryStructureBody',
    quoteKey: 'landingStoryStructureQuote',
    quoteFootKey: 'landingStoryStructureQuoteFoot',
    bridgeKey: 'landingStoryStructureBridge',
  },
  {
    id: 'privacy',
    media: 'featurePrivacy',
    kickerKey: 'landingStoryPrivacyKicker',
    headlineKey: 'landingStoryPrivacyHeadline',
    bodyKey: 'landingStoryPrivacyBody',
    quoteKey: 'landingStoryPrivacyQuote',
    quoteFootKey: 'landingStoryPrivacyQuoteFoot',
    bridgeKey: 'landingStoryPrivacyBridge',
  },
  {
    id: 'share',
    media: 'problem',
    kickerKey: 'landingStoryShareKicker',
    headlineKey: 'landingStoryShareHeadline',
    bodyKey: 'landingStoryShareBody',
    quoteKey: 'landingStoryShareQuote',
    quoteFootKey: 'landingStoryShareQuoteFoot',
    bridgeKey: 'landingStoryShareBridge',
  },
  {
    id: 'revise',
    media: 'featurePrivacy',
    kickerKey: 'landingStoryReviseKicker',
    headlineKey: 'landingStoryReviseHeadline',
    bodyKey: 'landingStoryReviseBody',
    quoteKey: 'landingStoryReviseQuote',
    quoteFootKey: 'landingStoryReviseQuoteFoot',
    bridgeKey: 'landingStoryReviseBridge',
  },
  {
    id: 'conversation',
    media: 'hero',
    kickerKey: 'landingStoryConversationKicker',
    headlineKey: 'landingStoryConversationHeadline',
    bodyKey: 'landingStoryConversationBody',
    quoteKey: 'landingStoryConversationQuote',
    quoteFootKey: 'landingStoryConversationQuoteFoot',
    bridgeKey: 'landingStoryConversationBridge',
  },
  {
    id: 'mutual',
    media: 'problem',
    kickerKey: 'landingStoryMutualKicker',
    headlineKey: 'landingStoryMutualHeadline',
    bodyKey: 'landingStoryMutualBody',
    quoteKey: 'landingStoryMutualQuote',
    quoteFootKey: 'landingStoryMutualQuoteFoot',
    bridgeKey: 'landingStoryMutualBridge',
  },
  {
    id: 'experience',
    media: 'featurePrivacy',
    kickerKey: 'landingStoryExperienceKicker',
    headlineKey: 'landingStoryExperienceHeadline',
    bodyKey: 'landingStoryExperienceBody',
    quoteKey: 'landingStoryExperienceQuote',
    quoteFootKey: 'landingStoryExperienceQuoteFoot',
    bridgeKey: 'landingStoryExperienceBridge',
  },
] as const;
