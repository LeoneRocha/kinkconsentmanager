import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Spinner neutro do loading sóbrio (variante `spinner`): anel simples em `currentColor`, sem texto. */
@Component({
  selector: 'app-spinner-figure',
  templateUrl: './spinner-figure.component.svg',
  styleUrl: './spinner-figure.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpinnerFigureComponent {}
