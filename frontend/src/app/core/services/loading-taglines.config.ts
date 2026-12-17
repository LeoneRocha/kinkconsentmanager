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
 * 1. crie as chaves `loadingTagline<Nome><N>` em `assets/i18n/loading-mascot/{pt-BR,en-US,es-ES}.json` (namespace `ui`);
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

/** Convenção das chaves de frase por data: `loadingTaglineDateYYYYMMDD` ou `loadingTaglineDateYYYYMM`, com sufixo `_N` opcional. */
export const LOADING_TAGLINE_DATE_KEY_PATTERN = /^loadingTaglineDate(\d{8}|\d{6})(?:_\d+)?$/;

/** Prefixo comum das chaves de frase por data (usado para descobri-las no i18n). */
export const LOADING_TAGLINE_DATE_KEY_PREFIX = 'loadingTaglineDate';

interface ParsedDateKey {
  year: number;
  month: number;
  day: number | null;
}

/** Interpreta uma chave de data; devolve `null` se não casar com o regex ou se a data não existir no calendário. */
export function parseLoadingTaglineDateKey(key: string): ParsedDateKey | null {
  const match = LOADING_TAGLINE_DATE_KEY_PATTERN.exec(key);
  if (!match) {
    return null;
  }
  const digits = match[1];
  const year = Number(digits.slice(0, 4));
  const month = Number(digits.slice(4, 6));
  if (month < 1 || month > 12) {
    return null;
  }
  if (digits.length === 6) {
    return { year, month, day: null };
  }
  const day = Number(digits.slice(6, 8));
  const probe = new Date(year, month - 1, day);
  const isRealDay =
    probe.getFullYear() === year && probe.getMonth() === month - 1 && probe.getDate() === day;
  return isRealDay ? { year, month, day } : null;
}

/**
 * Chaves de data (`loadingTaglineDateYYYYMMDD[_N]` / `loadingTaglineDateYYYYMM[_N]`) que valem na data local:
 * as do dia, ou, se não houver, as do mês. Chaves inválidas ou de outra data são ignoradas.
 */
export function resolveDatedTaglineKeys(date: Date, availableKeys: readonly string[]): string[] {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const parsed = availableKeys
    .map((key) => ({ key, info: parseLoadingTaglineDateKey(key) }))
    .filter((entry): entry is { key: string; info: ParsedDateKey } => entry.info !== null)
    .filter(({ info }) => info.year === year && info.month === month);
  const ofDay = parsed.filter(({ info }) => info.day === day).map(({ key }) => key);
  if (ofDay.length > 0) {
    return ofDay;
  }
  return parsed.filter(({ info }) => info.day === null).map(({ key }) => key);
}

/**
 * Devolve as chaves do pool de frases na data local. Precedência: frases do dia, do mês (`availableKeys`),
 * temporada ativa e, por fim, as padrão.
 */
export function resolveLoadingTaglineKeys(
  date: Date,
  availableKeys: readonly string[] = [],
): string[] {
  const dated = resolveDatedTaglineKeys(date, availableKeys);
  if (dated.length > 0) {
    return dated;
  }
  return findActiveSeason(date)?.keys ?? DEFAULT_LOADING_TAGLINE_KEYS;
}

/** Chave de storage (local) da última frase do loading / easter egg de duplo clique. Não é dado sensível. */
export const LAST_LOADING_TAGLINE_STORAGE_KEY = 'kcm:last-loading-tagline';

/** Chave de storage (local) da última mensagem do mascote. Não é dado sensível. */
export const LAST_MASCOT_MESSAGE_STORAGE_KEY = 'kcm:last-mascot-message';

/**
 * Sorteia uma chave do pool sem repetir `last`. Se o pool tiver mais de um item e contiver `last`, ele é
 * excluído do sorteio; com um único item, devolve esse item mesmo repetindo. `random` deve estar em [0, 1).
 */
export function pickExcluding(
  keys: readonly string[],
  last: string | null,
  random: () => number,
): string {
  const pool = keys.length > 1 && last !== null ? keys.filter((key) => key !== last) : keys;
  const candidates = pool.length > 0 ? pool : keys;
  const index = Math.min(Math.floor(random() * candidates.length), candidates.length - 1);
  return candidates[Math.max(index, 0)];
}
