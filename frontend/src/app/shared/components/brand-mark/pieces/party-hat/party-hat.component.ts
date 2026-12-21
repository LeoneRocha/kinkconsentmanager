import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Chapéu de festa com confete (Ano Novo). Usado como `<svg:g appBrandPartyHat />` dentro do `app-brand-mark`. */
@Component({
  selector: '[appBrandPartyHat]',
  templateUrl: './party-hat.component.svg',
  styleUrl: './party-hat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandPartyHatComponent {}
