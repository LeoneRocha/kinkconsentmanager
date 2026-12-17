import loadingSeasonsJson from '../config/loading-seasons.json';

/** Intervalo inclusivo de datas no formato `MM-DD`. Se `from > to`, o intervalo cruza o ano (ex.: 12-30 a 01-02). */
export interface LoadingTaglineRange {
  from: string;
  to: string;
}

/** Temporada (data comemorativa) com suas frases (chaves de `ui` no i18n) e os intervalos em que fica ativa. */
export interface LoadingTaglineSeason {
  id: string;
  keys: string[];
  ranges: LoadingTaglineRange[];
}

/** Frases usadas fora de qualquer temporada. */
export const DEFAULT_LOADING_TAGLINE_KEYS: string[] = [
  'loadingTaglineDefault1',
  'loadingTaglineDefault2',
  'loadingTaglineDefault3',
  'loadingTaglineDefault4',
  'loadingTaglineDefault5',
];

/** Chaves de frase (namespace `ui` do i18n) de cada temporada, indexadas pelo `id` de `loading-seasons.json`. */
const SEASON_TAGLINE_KEYS: Readonly<Record<string, string[]>> = {
  christmas: ['loadingTaglineChristmas1', 'loadingTaglineChristmas2'],
  'new-year': ['loadingTaglineNewYear1', 'loadingTaglineNewYear2'],
  valentine: ['loadingTaglineValentine1'],
  halloween: ['loadingTaglineHalloween1'],
  'fetish-day': ['loadingTaglineFetishDay1'],
  'bdsm-day': ['loadingTaglineBdsmDay1'],
};

/**
 * Temporadas do loading. As datas ficam em `core/config/loading-seasons.json` (fonte única, também lida pelos
 * scripts de build). Para adicionar uma nova:
 * 1. crie as chaves `loadingTagline<Nome><N>` em `assets/i18n/common/{pt-BR,en-US,es-ES}.json` (namespace `ui`);
 * 2. acrescente o item `{ id, ranges }` em `loading-seasons.json` (datas `MM-DD` inclusivas; `from > to` cruza o ano);
 * 3. associe o `id` às chaves em `SEASON_TAGLINE_KEYS`;
 * 4. se duas temporadas se sobrepuserem, vale a primeira da lista.
 */
export const LOADING_TAGLINE_SEASONS: LoadingTaglineSeason[] = loadingSeasonsJson.seasons.map(
  (season) => ({
    id: season.id,
    keys: SEASON_TAGLINE_KEYS[season.id] ?? DEFAULT_LOADING_TAGLINE_KEYS,
    ranges: season.ranges,
  }),
);

function toMonthDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}-${day}`;
}

function isInRange(monthDay: string, range: LoadingTaglineRange): boolean {
  if (range.from <= range.to) {
    return monthDay >= range.from && monthDay <= range.to;
  }
  return monthDay >= range.from || monthDay <= range.to;
}

function findActiveSeason(date: Date): LoadingTaglineSeason | undefined {
  const monthDay = toMonthDay(date);
  return LOADING_TAGLINE_SEASONS.find((s) => s.ranges.some((range) => isInRange(monthDay, range)));
}

/** Devolve o `id` da temporada ativa na data (data local) ou `null` fora de qualquer temporada. */
export function resolveActiveSeasonId(date: Date): string | null {
  return findActiveSeason(date)?.id ?? null;
}

/** Devolve as chaves da temporada ativa na data (data local) ou, sem temporada, as chaves padrão. */
export function resolveLoadingTaglineKeys(date: Date): string[] {
  return findActiveSeason(date)?.keys ?? DEFAULT_LOADING_TAGLINE_KEYS;
}
