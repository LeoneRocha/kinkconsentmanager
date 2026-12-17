import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SchemaTranslatePipe } from '../../pipes';

/** Poses do mascote (diabinho) usadas nas páginas e banners de status. */
export type MascotPose =
  'lost' | 'forbidden' | 'error' | 'offline' | 'maintenance' | 'rate-limit' | 'sleepy';

const MASCOT_ARIA_KEYS: Readonly<Record<MascotPose, string>> = {
  lost: 'statusMascotLost',
  forbidden: 'statusMascotForbidden',
  error: 'statusMascotError',
  offline: 'statusMascotOffline',
  maintenance: 'statusMascotMaintenance',
  'rate-limit': 'statusMascotRateLimit',
  sleepy: 'statusMascotSleepy',
};

/** Contador para ids únicos de gradiente por instância (evita colisão de `url(#id)`). */
let nextInstanceId = 0;

/** Mascote das páginas de status: SVG inline leve, fundo transparente, 7 poses. */
@Component({
  selector: 'app-mascot',
  imports: [SchemaTranslatePipe],
  templateUrl: './app-mascot.component.html',
  styleUrl: './app-mascot.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppMascotComponent {
  readonly pose = input<MascotPose>('lost');
  /** Tamanho CSS opcional (ex.: `12rem`); sem valor usa o `clamp()` padrão. */
  readonly size = input<string | null>(null);

  protected readonly gradientId = `app-mascot-g-${nextInstanceId++}`;
  protected readonly gradientRef = `url(#${this.gradientId})`;
  protected readonly ariaKey = computed(() => MASCOT_ARIA_KEYS[this.pose()]);
}
