import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Contador para ids únicos de gradiente por instância (evita colisão de `url(#id)` no DOM). */
let nextInstanceId = 0;

/** Laço (variante `abstract`): SVG de template externo, com gradiente de id único. */
@Component({
  selector: 'app-abstract-figure',
  templateUrl: './abstract-figure.component.svg',
  styleUrl: './abstract-figure.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AbstractFigureComponent {
  private readonly instanceId = nextInstanceId++;
  protected readonly gradientId = `app-loading-r-${this.instanceId}`;
  protected readonly gradientRef = `url(#${this.gradientId})`;
}
