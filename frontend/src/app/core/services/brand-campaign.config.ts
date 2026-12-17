/** Prefixo comum das chaves de campanha da marca (namespace `ui` do i18n). */
export const BRAND_CAMPAIGN_KEY_PREFIX = 'brandCampaign';

/**
 * Convenção das chaves: `brandCampaignMMDD` (dia fixo, todo ano) ou `brandCampaignMM` (mês inteiro, todo ano),
 * com sufixo `_N` opcional para mais de uma campanha na mesma data.
 */
export const BRAND_CAMPAIGN_KEY_PATTERN = /^brandCampaign(\d{4}|\d{2})(?:_\d+)?$/;

/** Separador dos textos quando há mais de uma campanha na data (quebra de linha no `title`). */
export const BRAND_CAMPAIGN_TEXT_SEPARATOR = '\n';

const DAYS_IN_MONTH_LEAP_YEAR = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export interface ParsedBrandCampaignKey {
  month: number;
  day: number | null;
}

/** Interpreta uma chave de campanha; devolve `null` se não casar com o padrão ou se o dia/mês não existir. */
export function parseBrandCampaignKey(key: string): ParsedBrandCampaignKey | null {
  const match = BRAND_CAMPAIGN_KEY_PATTERN.exec(key);
  if (!match) {
    return null;
  }
  const digits = match[1];
  const month = Number(digits.slice(0, 2));
  if (month < 1 || month > 12) {
    return null;
  }
  if (digits.length === 2) {
    return { month, day: null };
  }
  const day = Number(digits.slice(2, 4));
  if (day < 1 || day > DAYS_IN_MONTH_LEAP_YEAR[month - 1]) {
    return null;
  }
  return { month, day };
}

/**
 * Chaves de campanha que valem na data local (todo ano): as do dia, ou, se não houver, as do mês.
 * Chaves malformadas ou de outra data são ignoradas. A ordem de `availableKeys` é mantida.
 */
export function resolveBrandCampaignKeys(date: Date, availableKeys: readonly string[]): string[] {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const parsed = availableKeys
    .map((key) => ({ key, info: parseBrandCampaignKey(key) }))
    .filter((entry): entry is { key: string; info: ParsedBrandCampaignKey } => entry.info !== null)
    .filter(({ info }) => info.month === month);
  const ofDay = parsed.filter(({ info }) => info.day === day).map(({ key }) => key);
  if (ofDay.length > 0) {
    return ofDay;
  }
  return parsed.filter(({ info }) => info.day === null).map(({ key }) => key);
}
