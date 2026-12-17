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

/**
 * Temporadas do loading. Para adicionar uma nova:
 * 1. crie as chaves `loadingTagline<Nome><N>` em `assets/i18n/common/{pt-BR,en-US,es-ES}.json` (namespace `ui`);
 * 2. acrescente aqui um item `{ id, keys, ranges }` com as datas `MM-DD` (inclusivas; `from > to` cruza o ano);
 * 3. se duas temporadas se sobrepuserem, vale a primeira da lista.
 */
export const LOADING_TAGLINE_SEASONS: LoadingTaglineSeason[] = [
  {
    id: 'christmas',
    keys: ['loadingTaglineChristmas1', 'loadingTaglineChristmas2'],
    ranges: [{ from: '12-20', to: '12-26' }],
  },
  {
    id: 'new-year',
    keys: ['loadingTaglineNewYear1', 'loadingTaglineNewYear2'],
    ranges: [{ from: '12-30', to: '01-02' }],
  },
  {
    id: 'valentine',
    keys: ['loadingTaglineValentine1'],
    ranges: [
      { from: '02-14', to: '02-14' },
      { from: '06-12', to: '06-12' },
    ],
  },
  {
    id: 'halloween',
    keys: ['loadingTaglineHalloween1'],
    ranges: [{ from: '10-29', to: '10-31' }],
  },
  {
    id: 'fetish-day',
    keys: ['loadingTaglineFetishDay1'],
    ranges: [{ from: '01-15', to: '01-15' }],
  },
  {
    id: 'bdsm-day',
    keys: ['loadingTaglineBdsmDay1'],
    ranges: [{ from: '07-24', to: '07-24' }],
  },
];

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

/** Devolve as chaves da temporada ativa na data (data local) ou, sem temporada, as chaves padrão. */
export function resolveLoadingTaglineKeys(date: Date): string[] {
  const monthDay = toMonthDay(date);
  const season = LOADING_TAGLINE_SEASONS.find((s) =>
    s.ranges.some((range) => isInRange(monthDay, range)),
  );
  return season ? season.keys : DEFAULT_LOADING_TAGLINE_KEYS;
}
