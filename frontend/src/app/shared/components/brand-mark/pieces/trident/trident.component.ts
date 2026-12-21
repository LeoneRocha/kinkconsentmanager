import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Tridente da marca (versão padrão e datas de temporada). Usado como `<svg:g appBrandTrident />` dentro do `app-brand-mark`. */
@Component({
  selector: '[appBrandTrident]',
  templateUrl: './trident.component.svg',
  styleUrl: './trident.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandTridentComponent {}
