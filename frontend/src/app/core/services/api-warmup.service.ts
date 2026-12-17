import { HttpBackend, HttpClient } from '@angular/common/http';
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

/** Relógio em epoch ms (persistido entre reloads); injetável para testes determinísticos. */
export const API_WARMUP_CLOCK = new InjectionToken<() => number>('API_WARMUP_CLOCK', {
  providedIn: 'root',
  factory: (): (() => number) => () => Date.now(),
});

/**
 * Acorda a API (App Service que dorme por inatividade) chamando `GET /health` em segundo plano na abertura
 * ou reload do site, para o primeiro login não esperar o cold start.
 *
 * - Não bloqueia nada: dispara e esquece; falhas são ignoradas e a próxima abertura tenta de novo.
 * - Só grava a data de controle com 200; antes de `apiWarmup.intervalMs` desde ela, não chama de novo.
 * - Usa `HttpBackend` direto, sem interceptors: sem token, sem cookie e sem alimentar os avisos de
 *   manutenção/erro do banner, para ser transparente à pessoa.
 * - A data de controle não é dado da pessoa (só um carimbo técnico), por isso não entra na limpeza de logout.
 */
@Injectable({ providedIn: 'root' })
export class ApiWarmupService {
  private readonly config = inject(UI_BEHAVIOR_CONFIG).apiWarmup;
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly storage = inject(StorageService);
  private readonly now = inject(API_WARMUP_CLOCK);
  private readonly http = new HttpClient(inject(HttpBackend));

  private started = false;

  /** Dispara o aquecimento se estiver ligado, houver URL da API e a última chamada com 200 já tiver expirado. */
  warmUp(): void {
    if (this.started || !this.shouldCall()) {
      return;
    }
    this.started = true;

    this.http
      .get(this.buildHealthUrl(), { observe: 'response', responseType: 'text' })
      .pipe(take(1))
      .subscribe({
        next: (response) => {
          if (response.status === HTTP_OK) {
            this.rememberSuccess();
          }
        },
        // A API pode estar acordando ou fora do ar: sem data gravada, a próxima abertura tenta de novo.
        error: () => undefined,
      });
  }

  private shouldCall(): boolean {
    if (!this.config.enabled || trimTrailingSlashes(this.apiBaseUrl.trim()).length === 0) {
      return false;
    }
    const lastSuccess = this.readLastSuccess();
    if (lastSuccess === null) {
      return true;
    }
    const elapsed = this.now() - lastSuccess;
    // Data no futuro (relógio do aparelho mudou) conta como expirada.
    return elapsed < 0 || elapsed >= this.config.intervalMs;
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
}
