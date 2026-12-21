import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Gorro de Papai Noel (Natal). Usado como `<svg:g appBrandChristmasHat />` dentro do `app-brand-mark`. */
@Component({
  selector: '[appBrandChristmasHat]',
  templateUrl: './christmas-hat.component.svg',
  styleUrl: './christmas-hat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandChristmasHatComponent {}
