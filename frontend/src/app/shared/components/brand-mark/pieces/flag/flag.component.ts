import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Faixa de bandeira já posicionada no quadro da marca. */
interface FlagStripe {
  readonly y: number;
  readonly height: number;
  readonly color: string;
}

const FLAG_X = 68;
const FLAG_TOP = -2;
const FLAG_HEIGHT = 22;
/** Larguras das camadas do chevron, da mais larga (externa) para a mais estreita (interna). */
const CHEVRON_WIDTHS: readonly number[] = [8, 5.5, 3, 0.5];

/** Camada do chevron Progress Pride já com o caminho calculado. */
interface FlagChevronLayer {
  readonly path: string;
  readonly color: string;
}

/**
 * Bandeira no mastro da mão (Orgulho com chevron Progress Pride, Trans, Lésbica, Bissexual, Consciência Negra e BDSM Day).
 * Usado como `<svg:g appBrandFlag [stripes]="..." />` dentro do `app-brand-mark`.
 */
@Component({
  selector: '[appBrandFlag]',
  templateUrl: './flag.component.svg',
  styleUrl: './flag.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandFlagComponent {
  /** Cores das faixas, de cima para baixo; cada uma ocupa `22 / n` de altura. */
  readonly stripes = input<readonly string[]>([]);
  /** Desenha o coração da bandeira BDSM sobre as faixas. */
  readonly emblem = input(false);

  /** Cores do chevron Progress Pride, do externo para o interno; vazio não desenha chevron. */
  readonly chevron = input<readonly string[]>([]);

  protected readonly flagX = FLAG_X;
  protected readonly flagTop = FLAG_TOP;
  protected readonly flagHeight = FLAG_HEIGHT;
  protected readonly chevronLayers = computed<readonly FlagChevronLayer[]>(() =>
    this.chevron()
      .slice(0, CHEVRON_WIDTHS.length)
      .map((color, index) => ({
        path: `M${FLAG_X} ${FLAG_TOP}h${CHEVRON_WIDTHS[index]}l11 11 -11 11h-${CHEVRON_WIDTHS[index]}z`,
        color,
      })),
  );
  protected readonly rects = computed<readonly FlagStripe[]>(() => {
    const colors = this.stripes();
    const height = colors.length > 0 ? FLAG_HEIGHT / colors.length : 0;
    return colors.map((color, index) => ({
      y: Number((FLAG_TOP + index * height).toFixed(2)),
      height: Number((height + 0.2).toFixed(2)),
      color,
    }));
  });
}
