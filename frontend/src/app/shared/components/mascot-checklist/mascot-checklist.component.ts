import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SchemaTranslatePipe } from '../../pipes';

/** Contador para ids únicos de gradiente por instância (evita colisão de `url(#id)`). */
let nextInstanceId = 0;

/** Mascote (diabinho) segurando uma prancheta com checklist: SVG inline leve, fundo transparente. */
@Component({
  selector: 'app-mascot-checklist',
  imports: [SchemaTranslatePipe],
  templateUrl: './mascot-checklist.component.html',
  styleUrl: './mascot-checklist.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MascotChecklistComponent {
  /** Tamanho CSS opcional (ex.: `12rem`); sem valor usa o `clamp()` padrão. */
  readonly size = input<string | null>(null);
  /** Com `false`, a figura fica parada no estado final (checks marcados). */
  readonly animated = input<boolean>(true);

  protected readonly gradientId = `app-mascot-checklist-g-${nextInstanceId++}`;
  protected readonly gradientRef = `url(#${this.gradientId})`;
}
