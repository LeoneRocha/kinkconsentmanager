import { BrandVersionId } from '../../../core/services/brand-version.config';

/** Acessório de cabeça de cada versão. */
export type BrandMarkHead = 'christmas-hat' | 'party-hat' | 'witch-hat' | 'leather-cap';

/** Objeto da mão (o laço é desenhado à parte, por cima do braço). */
export type BrandMarkHand = 'trident' | 'heart-scepter' | 'flag' | 'umbrella';

/** Desenho de uma versão da marca: o corpo é sempre o mesmo, só mudam estes elementos. */
export interface BrandMarkLayout {
  /** Chapéu ou quepe; `null` quando não há acessório de cabeça. */
  readonly head: BrandMarkHead | null;
  /** Objeto da mão desenhado antes do braço; `null` quando a mão leva um laço. */
  readonly hand: BrandMarkHand | null;
  /** Cor do laço (desenhado depois do braço); `null` quando não há laço. */
  readonly ribbon: string | null;
  /** Sorriso discreto, usado nas datas de conscientização e memória. */
  readonly soft: boolean;
  /** Cores das faixas da bandeira, de cima para baixo (só com `hand: 'flag'`). */
  readonly stripes: readonly string[];
  /** Coração da bandeira BDSM (só com `hand: 'flag'`). */
  readonly emblem: boolean;
  /** Cores do chevron Progress Pride, do externo para o interno (só com `hand: 'flag'`). */
  readonly chevron: readonly string[];
}

/** Enquadramento do desenho; folga extra no topo e na direita para chapéus e bandeiras (D12). */
export const BRAND_MARK_VIEW_BOX = '-6 -9 100 100';

const BASE: BrandMarkLayout = {
  head: null,
  hand: 'trident',
  ribbon: null,
  soft: false,
  stripes: [],
  emblem: false,
  chevron: [],
};

const flag = (
  stripes: readonly string[],
  overrides: Partial<BrandMarkLayout> = {},
): BrandMarkLayout => ({
  ...BASE,
  hand: 'flag',
  stripes,
  ...overrides,
});

const ribbon = (color: string): BrandMarkLayout => ({
  ...BASE,
  hand: null,
  ribbon: color,
  soft: true,
});

/** Layout por versão. A versão desconhecida cai em `default`. */
export const BRAND_MARK_LAYOUTS: Readonly<Record<BrandVersionId, BrandMarkLayout>> = {
  default: BASE,
  christmas: { ...BASE, head: 'christmas-hat' },
  'new-year': { ...BASE, head: 'party-hat' },
  valentine: { ...BASE, hand: 'heart-scepter' },
  halloween: { ...BASE, head: 'witch-hat' },
  'fetish-day': { ...BASE, head: 'leather-cap' },
  'bdsm-day': flag(
    [
      '#111827',
      '#1d4ed8',
      '#111827',
      '#1d4ed8',
      '#f8fafc',
      '#1d4ed8',
      '#111827',
      '#1d4ed8',
      '#111827',
    ],
    { emblem: true },
  ),
  pride: flag(['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'], {
    chevron: ['#000000', '#784f17', '#5bcefa', '#f5a9b8'],
  }),
  trans: flag(['#5bcefa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcefa'], { soft: true }),
  lesbian: flag(['#d52d00', '#ff9a56', '#ffffff', '#d362a4', '#a30262']),
  bisexual: flag(['#d60270', '#d60270', '#9b4f96', '#0038a8', '#0038a8']),
  'black-consciousness': flag(['#e31b23', '#111827', '#00853f'], { soft: true }),
  women: ribbon('#ec4899'),
  'violence-women': ribbon('#f97316'),
  aids: ribbon('#dc2626'),
  'sex-workers': { ...BASE, hand: 'umbrella', soft: true },
};

/** Layout da versão informada; versão desconhecida (ex.: valor vindo de fora dos tipos) usa o padrão. */
export function resolveBrandMarkLayout(version: string): {
  id: BrandVersionId;
  layout: BrandMarkLayout;
} {
  const known = Object.prototype.hasOwnProperty.call(BRAND_MARK_LAYOUTS, version);
  const id = (known ? version : 'default') as BrandVersionId;
  return { id, layout: BRAND_MARK_LAYOUTS[id] };
}
