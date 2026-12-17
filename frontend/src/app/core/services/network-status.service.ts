import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';

const SECOND_MS = 1000;

/**
 * Estado de conectividade e de saúde da API exposto em Signals para o banner de status:
 * offline (eventos do navegador), restaurada (aviso temporário), manutenção (503 ou API inalcançável),
 * contagem regressiva do 429 e sessão expirada em rota pública. Os timers são limpos pelo `DestroyRef`.
 */
@Injectable({ providedIn: 'root' })
export class NetworkStatusService {
  private readonly config = inject(UI_BEHAVIOR_CONFIG).resilience;
  private readonly destroyRef = inject(DestroyRef);

  private readonly offlineSignal = signal(
    typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  private readonly restoredSignal = signal(false);
  private readonly maintenanceSignal = signal(false);
  private readonly rateLimitSecondsLeftSignal = signal(0);
  private readonly sessionExpiredSignal = signal(false);

  readonly offline = this.offlineSignal.asReadonly();
  readonly restored = this.restoredSignal.asReadonly();
  readonly maintenance = this.maintenanceSignal.asReadonly();
  readonly rateLimitSecondsLeft = this.rateLimitSecondsLeftSignal.asReadonly();
  readonly sessionExpired = this.sessionExpiredSignal.asReadonly();

  private consecutiveNetworkFailures = 0;
  private rateLimitEndsAt = 0;
  private restoredTimer: ReturnType<typeof setTimeout> | null = null;
  private rateLimitTimer: ReturnType<typeof setInterval> | null = null;

  private readonly onOffline = (): void => {
    this.clearRestoredTimer();
    this.restoredSignal.set(false);
    this.offlineSignal.set(true);
  };

  private readonly onOnline = (): void => {
    const wasOffline = this.offlineSignal();
    this.offlineSignal.set(false);
    this.consecutiveNetworkFailures = 0;
    if (wasOffline) {
      this.showRestoredNotice();
    }
  };

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('offline', this.onOffline);
      window.addEventListener('online', this.onOnline);
    }
    this.destroyRef.onDestroy(() => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', this.onOffline);
        window.removeEventListener('online', this.onOnline);
      }
      this.clearRestoredTimer();
      this.clearRateLimitTimer();
    });
  }

  /** Falha de rede (status 0) contra a API; ao atingir o limiar marca manutenção. */
  registerNetworkFailure(): void {
    this.consecutiveNetworkFailures++;
    if (this.consecutiveNetworkFailures >= this.config.apiUnreachableThreshold) {
      this.maintenanceSignal.set(true);
    }
  }

  /** Resposta bem-sucedida da API: zera o contador de falhas e a manutenção. */
  registerApiSuccess(): void {
    this.consecutiveNetworkFailures = 0;
    this.maintenanceSignal.set(false);
  }

  /** 503 da API: manutenção. */
  registerMaintenance(): void {
    this.maintenanceSignal.set(true);
  }

  /** 429: inicia a contagem regressiva, limitada a `rateLimitMaxCooldownMs` (padrão se `null`). */
  registerRateLimit(retryAfterMs: number | null): void {
    const requested =
      retryAfterMs !== null && Number.isFinite(retryAfterMs) && retryAfterMs > 0
        ? retryAfterMs
        : this.config.rateLimitDefaultCooldownMs;
    const cooldownMs = Math.min(requested, this.config.rateLimitMaxCooldownMs);
    this.rateLimitEndsAt = Date.now() + cooldownMs;
    this.clearRateLimitTimer();
    this.updateRateLimitSeconds();
    this.rateLimitTimer = setInterval(() => this.updateRateLimitSeconds(), SECOND_MS);
  }

  /** Sessão encerrada pelo servidor em rota pública (sem redirect). */
  markSessionExpired(): void {
    this.sessionExpiredSignal.set(true);
  }

  clearSessionExpired(): void {
    this.sessionExpiredSignal.set(false);
  }

  private updateRateLimitSeconds(): void {
    const left = Math.max(0, Math.ceil((this.rateLimitEndsAt - Date.now()) / SECOND_MS));
    this.rateLimitSecondsLeftSignal.set(left);
    if (left === 0) {
      this.clearRateLimitTimer();
    }
  }

  private showRestoredNotice(): void {
    this.clearRestoredTimer();
    this.restoredSignal.set(true);
    this.restoredTimer = setTimeout(() => {
      this.restoredTimer = null;
      this.restoredSignal.set(false);
    }, this.config.connectionRestoredNoticeMs);
  }

  private clearRestoredTimer(): void {
    if (this.restoredTimer !== null) {
      clearTimeout(this.restoredTimer);
      this.restoredTimer = null;
    }
  }

  private clearRateLimitTimer(): void {
    if (this.rateLimitTimer !== null) {
      clearInterval(this.rateLimitTimer);
      this.rateLimitTimer = null;
    }
  }
}
