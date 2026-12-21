import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Chapéu de bruxa (Halloween). Usado como `<svg:g appBrandWitchHat />` dentro do `app-brand-mark`. */
@Component({
  selector: '[appBrandWitchHat]',
  templateUrl: './witch-hat.component.svg',
  styleUrl: './witch-hat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandWitchHatComponent {}
