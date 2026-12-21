import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Contador para ids únicos de gradiente por instância (evita colisão de `url(#id)` no DOM). */
let nextInstanceId = 0;

/** Arma do diabinho: `whip` (chicote, loading) ou `trident` (tridente, marca do header e do rodapé). */
export type DevilFigureVariant = 'whip' | 'trident';

/**
 * Enquadramento de cada variante. O tridente usa um quadro que centraliza o rosto na vertical,
 * o mesmo do `app-brand-mark` (marca do header e do rodapé; `public/brand-mark.svg` fica só como referência), para o ícone parado e o animado terem o mesmo tamanho no hover.
 */
const VIEW_BOXES: Readonly<Record<DevilFigureVariant, string>> = {
  whip: '0 0 96 96',
  trident: '-6 -9 100 100',
};

/** Boneco do loading (variante `devil`): SVG de template externo, com gradiente de id único. */
@Component({
  selector: 'app-devil-figure',
  templateUrl: './devil-figure.component.svg',
  styleUrl: './devil-figure.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.app-devil-figure--trident]': "variant() === 'trident'",
  },
})
export class DevilFigureComponent {
  /** Chicote (padrão, loading) ou tridente; no tridente só a arma se mexe. */
  readonly variant = input<DevilFigureVariant>('whip');

  private readonly instanceId = nextInstanceId++;
  protected readonly gradientId = `app-loading-g-${this.instanceId}`;
  protected readonly gradientRef = `url(#${this.gradientId})`;
  protected readonly viewBox = computed(() => VIEW_BOXES[this.variant()]);
}
