# Landing (`/`)

Public presentation page at the app root. It does **not** auto-redirect signed-in users; `/explore` remains the Explore screen.

## Structure

```
landing/
  pages/landing-page/          # thin shell composing sections
  components/
    landing-hero/
    landing-story-band/        # config: landing-story.config.ts
    landing-features/          # config: landing-features.config.ts
    landing-steps/             # config: landing-steps.config.ts
    landing-privacy-band/
    landing-final-cta/
  styles/_landing-ui.scss      # shared tokens/classes (@use in sections)
  landing-media.config.ts
  landing-media.service.ts     # shared image fallback state (provided on page)
```

## Sections

1. **Hero** — brand-first, headline, CTAs, privacy microcopy.
2. **Story carousel** — swipeable mid-band (problem first, then structure/privacy/share/revise + conversation/mutual/experience). Edit `LANDING_STORY_SLIDES`.
3. **Features** — alternating rows (limits, privacy, export + modes, negotiate). Edit `LANDING_FEATURE_ROWS`.
4. **How it works** — numbered steps. Edit `LANDING_STEPS`.
5. **Privacy** — short promise + link to `/privacy`.
6. **Final CTA** — checklist + download/install.

Copy lives in `src/assets/i18n/pages/landing/{locale}.json` (loaded via `CompositeTranslateLoader`).

### Motion timings (`UI_BEHAVIOR_CONFIG.uiMotion`)

Tune in `src/app/core/config/ui-behavior.json` (block `uiMotion`):

- `storyAutoplayIntervalMs` — dwell before auto-advance (default `30000`)
- `carouselTransitionMs` — slide ease duration (default `1400`)
- `landingRevealMs` / `landingRevealStaggerMs` — section fade-up

### Adding a story slide

1. Append an entry to [`landing-story.config.ts`](./landing-story.config.ts).
2. Optionally add media in [`landing-media.config.ts`](./landing-media.config.ts) + `assets/landing/`.
3. Add matching i18n keys in every `pages/landing/{locale}.json`.

### Adding a feature row or step

- Features: append to [`landing-features.config.ts`](./landing-features.config.ts) + i18n.
- Steps: append to [`landing-steps.config.ts`](./landing-steps.config.ts) + i18n.

## Swappable images

Config: [`landing-media.config.ts`](./landing-media.config.ts)

| Slot             | Default path                          | Suggested size | Notes                                              |
| ---------------- | ------------------------------------- | -------------- | -------------------------------------------------- |
| `hero`           | `/assets/landing/hero.svg`            | 1920×1080      | Full-bleed background; dark overlay applied in CSS |
| `problem`        | `/assets/landing/problem.svg`         | 1200×900       | Section visual                                     |
| `featurePrivacy` | `/assets/landing/feature-privacy.svg` | 1200×900       | Privacy feature media                              |

Folder: `src/assets/landing/`

### Checklist to replace with real photos

1. Export **WebP** (preferred) or **AVIF**; keep a JPEG/PNG fallback only if needed.
2. Name files to match the config (e.g. `hero.webp`) or update paths in `LANDING_MEDIA`.
3. Drop files into `src/assets/landing/` (commit binary assets intentionally).
4. Prefer compressed assets under ~300–500 KB for hero, ~150–250 KB for section images.
5. Reload `/` and confirm light / dark / dark-red themes still read well over the hero overlay.
6. If an image 404s or fails to load, the page applies `.landing-media--fallback` (CSS texture) so layout stays intact.

Initial repo assets are **abstract SVG placeholders** (no copyrighted stock photos).

## Future improvements

- Real photography or short muted looping video behind the hero overlay.
- Social proof / quotes (only with clear consent to publish).
- A/B variants for primary CTA (checklist-first vs sign-in-first).
- Locale-specific hero imagery if messaging diverges by language.
- Lazy-load below-the-fold media with blur-up placeholders.
