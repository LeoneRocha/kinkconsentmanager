# Landing (`/`)

Public presentation page at the app root. It does **not** auto-redirect signed-in users; `/dashboard` remains the panel.

## Sections

1. **Hero (full-bleed)** — brand-first, headline, subtitle, CTAs (checklist + sign up), privacy microcopy.
2. **Problem** — Bonded-style centered narrative + illustrative quote + bridge line.
3. **Features** — alternating rows (limits, privacy, export/share) with media slots.
4. **How it works** — three numbered steps.
5. **Privacy** — short promise + link to `/privacy`.
6. **Final CTA** — checklist + download/install.

Copy lives in `src/assets/i18n/pages/landing/{locale}.json` (loaded via `CompositeTranslateLoader`).

## Swappable images

Config: [`landing-media.config.ts`](./landing-media.config.ts)

| Slot | Default path | Suggested size | Notes |
| --- | --- | --- | --- |
| `hero` | `/assets/landing/hero.svg` | 1920×1080 | Full-bleed background; dark overlay applied in CSS |
| `problem` | `/assets/landing/problem.svg` | 1200×900 | Section visual |
| `featurePrivacy` | `/assets/landing/feature-privacy.svg` | 1200×900 | Privacy feature media |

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
- A/B variants for primary CTA (checklist-first vs sign-up-first).
- Locale-specific hero imagery if messaging diverges by language.
- Lazy-load below-the-fold media with blur-up placeholders.
