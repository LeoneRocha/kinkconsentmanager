import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Laço de conscientização (Dia da Mulher, violência contra mulheres e AIDS).
 * Usado como `<svg:g appBrandRibbon [color]="..." />` dentro do `app-brand-mark`.
 */
@Component({
  selector: '[appBrandRibbon]',
  templateUrl: './ribbon.component.svg',
  styleUrl: './ribbon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandRibbonComponent {
  /** Cor do laço. */
  readonly color = input('#dc2626');
}
