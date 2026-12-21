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

/**
 * Bandeira no mastro da mão (Orgulho, Trans, Lésbica, Bissexual, Consciência Negra e BDSM Day).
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

  protected readonly flagX = FLAG_X;
  protected readonly flagTop = FLAG_TOP;
  protected readonly flagHeight = FLAG_HEIGHT;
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
