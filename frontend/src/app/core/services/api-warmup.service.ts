import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { take } from 'rxjs';
import { UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';
import { trimTrailingSlashes } from '../utils/url-path.helpers';
import { API_BASE_URL } from './base-data.service';
import { StorageService } from './storage.service';

/** Chave em `localStorage` com a data (epoch ms) do último `/health` da API que respondeu 200. */
export const API_WARMUP_LAST_SUCCESS_STORAGE_KEY = 'kcm:api-warmup-last-success';

/** Caminho do liveness da API (`MapBasicLiveness` do backend). */
export const API_WARMUP_HEALTH_PATH = '/health';

const HTTP_OK = 200;
const MINUTE_MS = 60_000;

/** Relógio em epoch ms (persistido entre reloads); injetável para testes determinísticos. */
export const API_WARMUP_CLOCK = new InjectionToken<() => number>('API_WARMUP_CLOCK', {
  providedIn: 'root',
  factory: (): (() => number) => () => Date.now(),
});

/** Saída de log do aquecimento (padrão: `console`); injetável para testes. */
export type ApiWarmupLogger = Pick<Console, 'info' | 'warn' | 'debug'>;

export const API_WARMUP_LOGGER = new InjectionToken<ApiWarmupLogger>('API_WARMUP_LOGGER', {
  providedIn: 'root',
  factory: (): ApiWarmupLogger => console,
});

/** Estilos do selo `KCM · API warm-up` no console (`%c`). */
export const API_WARMUP_LOG_STYLES = {
  badge: 'background:#7b1fa2;color:#fff;padding:2px 6px;border-radius:4px 0 0 4px;font-weight:700',
  success: 'background:#2e7d32;color:#fff;padding:2px 6px;border-radius:0 4px 4px 0',
  warning: 'background:#f57c00;color:#111827;padding:2px 6px;border-radius:0 4px 4px 0',
  muted: 'background:#546e7a;color:#fff;padding:2px 6px;border-radius:0 4px 4px 0',
  reset: '',
} as const;

const LOG_PREFIX = '%cKCM%c API warm-up %c';

type SkipReason = 'disabled' | 'no-api-url' | 'recent';

/**
 * Acorda a API (App Service que dorme por inatividade) chamando `GET /health` em segundo plano na abertura
 * ou reload do site, para o primeiro login não esperar o cold start.
 *
 * - Não bloqueia nada: dispara e esquece; falhas são ignoradas e a próxima abertura tenta de novo.
 * - Só grava a data de controle com 200; antes de `apiWarmup.intervalMs` desde ela, não chama de novo.
 * - Usa `HttpBackend` direto, sem interceptors: sem token, sem cookie e sem alimentar os avisos de
 *   manutenção/erro do banner, para ser transparente à pessoa.
 * - Registra no console um log com selo colorido (sucesso em `info`, falha em `warn`, chamada pulada em
 *   `debug`). A linha vermelha "Failed to load resource" do navegador não pode ser suprimida pelo JS.
 * - A data de controle não é dado da pessoa (só um carimbo técnico), por isso não entra na limpeza de logout.
 */
@Injectable({ providedIn: 'root' })
export class ApiWarmupService {
  private readonly config = inject(UI_BEHAVIOR_CONFIG).apiWarmup;
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly storage = inject(StorageService);
  private readonly now = inject(API_WARMUP_CLOCK);
  private readonly logger = inject(API_WARMUP_LOGGER);
  private readonly http = new HttpClient(inject(HttpBackend));

  private started = false;

  /** Dispara o aquecimento se estiver ligado, houver URL da API e a última chamada com 200 já tiver expirado. */
  warmUp(): void {
    if (this.started) {
      return;
    }
    const skipReason = this.getSkipReason();
    if (skipReason !== null) {
      this.logSkip(skipReason);
      return;
    }
    this.started = true;

    const url = this.buildHealthUrl();
    const startedAt = this.now();
    this.http
      .get(url, { observe: 'response', responseType: 'text' })
      .pipe(take(1))
      .subscribe({
        next: (response) => {
          if (response.status === HTTP_OK) {
            this.rememberSuccess();
            this.logSuccess(this.now() - startedAt);
          }
        },
        // A API pode estar acordando ou fora do ar: sem data gravada, a próxima abertura tenta de novo.
        error: (error: unknown) => this.logFailure(url, error),
      });
  }

  private getSkipReason(): SkipReason | null {
    if (!this.config.enabled) {
      return 'disabled';
    }
    if (trimTrailingSlashes(this.apiBaseUrl.trim()).length === 0) {
      return 'no-api-url';
    }
    const lastSuccess = this.readLastSuccess();
    if (lastSuccess === null) {
      return null;
    }
    const elapsed = this.now() - lastSuccess;
    // Data no futuro (relógio do aparelho mudou) conta como expirada.
    return elapsed < 0 || elapsed >= this.config.intervalMs ? null : 'recent';
  }

  private readLastSuccess(): number | null {
    try {
      const value = this.storage.getLocal<unknown>(API_WARMUP_LAST_SUCCESS_STORAGE_KEY);
      return typeof value === 'number' && Number.isFinite(value) ? value : null;
    } catch {
      return null;
    }
  }

  private rememberSuccess(): void {
    try {
      this.storage.setLocal(API_WARMUP_LAST_SUCCESS_STORAGE_KEY, this.now());
    } catch {
      // Storage indisponível: o aquecimento segue funcionando, só sem a data de controle.
    }
  }

  private buildHealthUrl(): string {
    return `${trimTrailingSlashes(this.apiBaseUrl.trim())}${API_WARMUP_HEALTH_PATH}`;
  }

  private logSuccess(durationMs: number): void {
    this.logger.info(
      `${LOG_PREFIX}API is awake ✔%c in ${durationMs} ms. Next check after ${formatMinutes(this.config.intervalMs)}.`,
      API_WARMUP_LOG_STYLES.badge,
      API_WARMUP_LOG_STYLES.reset,
      API_WARMUP_LOG_STYLES.success,
      API_WARMUP_LOG_STYLES.reset,
    );
  }

  private logFailure(url: string, error: unknown): void {
    const status = error instanceof HttpErrorResponse ? error.status : null;
    const detail =
      status === 0 || status === null
        ? 'API unreachable (asleep, offline or blocked by CORS).'
        : `API answered ${status} (probably still starting).`;
    this.logger.warn(
      `${LOG_PREFIX}Could not wake the API%c ${detail} Nothing for the user to do: it retries on the next page load.\n↳ ${url}`,
      API_WARMUP_LOG_STYLES.badge,
      API_WARMUP_LOG_STYLES.reset,
      API_WARMUP_LOG_STYLES.warning,
      API_WARMUP_LOG_STYLES.reset,
    );
  }

  private logSkip(reason: SkipReason): void {
    const detail: Record<SkipReason, string> = {
      disabled: 'disabled in ui-behavior.json (apiWarmup.enabled = false).',
      'no-api-url': 'no API base URL in this build.',
      recent: `API was awake less than ${formatMinutes(this.config.intervalMs)} ago.`,
    };
    this.logger.debug(
      `${LOG_PREFIX}Skipped%c ${detail[reason]}`,
      API_WARMUP_LOG_STYLES.badge,
      API_WARMUP_LOG_STYLES.reset,
      API_WARMUP_LOG_STYLES.muted,
      API_WARMUP_LOG_STYLES.reset,
    );
  }
}

/** Formata ms como minutos legíveis (`1200000` -> `20 min`; abaixo de 1 min, em segundos). */
export function formatMinutes(ms: number): string {
  if (ms < MINUTE_MS) {
    return `${Math.round(ms / 1000)} s`;
  }
  const minutes = Math.round((ms / MINUTE_MS) * 10) / 10;
  return `${minutes} min`;
}
