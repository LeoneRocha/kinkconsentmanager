import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../core/routes';
import { NetworkStatusService } from '../../../core/services/network-status.service';
import { sanitizeReturnUrl } from '../../../core/utils/return-url.helper';
import { SchemaTranslatePipe } from '../../pipes';

/** Tipos de aviso, em ordem de prioridade (offline > manutenção > 429 > sessão expirada > restaurado). */
export type StatusBannerKind =
  'offline' | 'maintenance' | 'rate-limit' | 'session-expired' | 'restored';

const BANNER_KEYS: Readonly<Record<StatusBannerKind, string>> = {
  offline: 'statusBannerOffline',
  maintenance: 'statusBannerMaintenance',
  'rate-limit': 'statusBannerRateLimit',
  'session-expired': 'statusBannerSessionExpired',
  restored: 'statusBannerRestored',
};

/** Faixa de status global (abaixo do header): offline, manutenção, 429, sessão expirada e conexão restaurada. */
@Component({
  selector: 'app-status-banner',
  imports: [SchemaTranslatePipe],
  templateUrl: './app-status-banner.component.html',
  styleUrl: './app-status-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppStatusBannerComponent {
  private readonly network = inject(NetworkStatusService);
  private readonly router = inject(Router);

  /** Tipo dispensado pelo usuário; volta a aparecer se o tipo ativo mudar. */
  private readonly dismissedKind = signal<StatusBannerKind | null>(null);

  protected readonly rateLimitSecondsLeft = this.network.rateLimitSecondsLeft;

  /** Segundos do início do 429 (fixo): o leitor de tela anuncia só no início e no fim, não a cada tick. */
  protected readonly rateLimitStartSeconds = signal(0);
  protected readonly rateLimitEnded = signal(false);

  constructor() {
    effect(() => {
      const seconds = this.rateLimitSecondsLeft();
      untracked(() => {
        if (seconds > 0) {
          if (this.rateLimitStartSeconds() === 0) {
            this.rateLimitStartSeconds.set(seconds);
          }
          this.rateLimitEnded.set(false);
        } else if (this.rateLimitStartSeconds() > 0) {
          this.rateLimitStartSeconds.set(0);
          this.rateLimitEnded.set(true);
        }
      });
    });
  }

  /** Aviso ativo de maior prioridade, ou `null`. */
  protected readonly kind = computed<StatusBannerKind | null>(() => {
    let active: StatusBannerKind | null = null;
    if (this.network.offline()) {
      active = 'offline';
    } else if (this.network.maintenance()) {
      active = 'maintenance';
    } else if (this.network.rateLimitSecondsLeft() > 0) {
      active = 'rate-limit';
    } else if (this.network.sessionExpired()) {
      active = 'session-expired';
    } else if (this.network.restored()) {
      active = 'restored';
    }
    return active !== null && active === this.dismissedKind() ? null : active;
  });

  protected readonly messageKey = computed(() => {
    const kind = this.kind();
    return kind ? BANNER_KEYS[kind] : '';
  });

  /** Offline e 429 se resolvem sozinhos e não podem ser dispensados. */
  protected readonly dismissible = computed(() => {
    const kind = this.kind();
    return kind !== null && kind !== 'offline' && kind !== 'rate-limit';
  });

  protected dismiss(): void {
    this.dismissedKind.set(this.kind());
  }

  /** Leva ao login preservando a URL atual sanitizada. */
  protected signIn(): void {
    const returnUrl = sanitizeReturnUrl(this.router.url);
    void this.router.navigate([...APP_ROUTE_COMMANDS.signin], {
      queryParams: { ...(returnUrl ? { returnUrl } : {}), reason: 'expired' },
    });
  }
}
