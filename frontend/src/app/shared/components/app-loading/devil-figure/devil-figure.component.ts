import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Contador para ids únicos de gradiente por instância (evita colisão de `url(#id)` no DOM). */
let nextInstanceId = 0;

/** Boneco do loading (variante `devil`): SVG de template externo, com gradiente de id único. */
@Component({
  selector: 'app-devil-figure',
  templateUrl: './devil-figure.component.svg',
  styleUrl: './devil-figure.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DevilFigureComponent {
  private readonly instanceId = nextInstanceId++;
  protected readonly gradientId = `app-loading-g-${this.instanceId}`;
  protected readonly gradientRef = `url(#${this.gradientId})`;
}
