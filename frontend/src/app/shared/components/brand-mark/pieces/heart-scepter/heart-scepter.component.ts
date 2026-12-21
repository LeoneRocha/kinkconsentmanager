import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Cetro com coração no lugar do tridente (Namorados). Usado como `<svg:g appBrandHeartScepter />` dentro do `app-brand-mark`. */
@Component({
  selector: '[appBrandHeartScepter]',
  templateUrl: './heart-scepter.component.svg',
  styleUrl: './heart-scepter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandHeartScepterComponent {}
