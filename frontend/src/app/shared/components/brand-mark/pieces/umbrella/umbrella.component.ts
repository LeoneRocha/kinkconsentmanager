import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Guarda-chuva vermelho (trabalhadoras e trabalhadores do sexo). Usado como `<svg:g appBrandUmbrella />` dentro do `app-brand-mark`. */
@Component({
  selector: '[appBrandUmbrella]',
  templateUrl: './umbrella.component.svg',
  styleUrl: './umbrella.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandUmbrellaComponent {}
