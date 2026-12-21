import brandVersionsJson from '../config/brand-versions.json';
import { LOADING_TAGLINE_SEASONS, isInRange, toMonthDay } from './loading-taglines.config';

/**
 * Versões do desenho da marca (header e rodapé): o diabinho padrão, as 6 temporadas de `loading-seasons.json`
 * (mesmo `id`) e as 9 campanhas de `brand-versions.json`.
 */
export type BrandVersionId =
  | 'default'
  | 'christmas'
  | 'new-year'
  | 'valentine'
  | 'halloween'
  | 'fetish-day'
  | 'bdsm-day'
  | 'black-consciousness'
  | 'trans'
  | 'pride'
  | 'lesbian'
  | 'bisexual'
  | 'women'
  | 'violence-women'
  | 'aids'
  | 'sex-workers';

/** Campanha de `brand-versions.json`: dias fixos (`MM-DD`) e/ou meses inteiros (1 a 12), todo ano. */
interface BrandVersionCampaign {
  id: BrandVersionId;
  days: string[];
  months: number[];
}

/** Campanhas na ordem do JSON; em empate no mesmo dia vale a primeira (Consciência Negra antes de Memória Trans). */
const BRAND_VERSION_CAMPAIGNS: readonly BrandVersionCampaign[] = brandVersionsJson.campaigns.map(
  (campaign) => ({
    id: campaign.id as BrandVersionId,
    days: campaign.days ?? [],
    months: (campaign as { months?: number[] }).months ?? [],
  }),
);

const isSingleDay = (range: { from: string; to: string }): boolean => range.from === range.to;

/**
 * Versão da marca na data local. Precedência:
 * 1. dia exato (campanhas por dia e temporadas de um dia só: 01-15, 02-14, 06-12, 07-24);
 * 2. temporada com intervalo (christmas, new-year, halloween);
 * 3. mês inteiro (orgulho em junho);
 * 4. `default`.
 */
export function resolveBrandVersionId(date: Date): BrandVersionId {
  const monthDay = toMonthDay(date);
  const month = date.getMonth() + 1;

  const dayCampaign = BRAND_VERSION_CAMPAIGNS.find((c) => c.days.includes(monthDay));
  if (dayCampaign) {
    return dayCampaign.id;
  }
  const daySeason = LOADING_TAGLINE_SEASONS.find((s) =>
    s.ranges.some((range) => isSingleDay(range) && range.from === monthDay),
  );
  if (daySeason) {
    return daySeason.id as BrandVersionId;
  }
  const rangeSeason = LOADING_TAGLINE_SEASONS.find((s) =>
    s.ranges.some((range) => !isSingleDay(range) && isInRange(monthDay, range)),
  );
  if (rangeSeason) {
    return rangeSeason.id as BrandVersionId;
  }
  const monthCampaign = BRAND_VERSION_CAMPAIGNS.find((c) => c.months.includes(month));
  return monthCampaign?.id ?? 'default';
}
