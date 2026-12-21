import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Quepe de couro (Dia do Fetiche). Usado como `<svg:g appBrandLeatherCap />` dentro do `app-brand-mark`. */
@Component({
  selector: '[appBrandLeatherCap]',
  templateUrl: './leather-cap.component.svg',
  styleUrl: './leather-cap.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandLeatherCapComponent {}
