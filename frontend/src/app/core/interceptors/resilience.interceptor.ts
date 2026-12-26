import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { API_BASE_URL, NetworkStatusService, ResilienceService } from '../services';
import { isTargetApiUrl } from '../utils/api-url.helpers';

const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVICE_UNAVAILABLE = 503;
const SECOND_MS = 1000;
const DIGITS_ONLY_REGEX = /^\d+$/;

/**
 * Marca uma requisição HTTP como tratada localmente pela feature.
 * Quando `true`, 429/503/5xx não acionam os avisos globais de manutenção ou rate limit;
 * falhas de rede (status 0) e sucessos continuam sendo registrados.
 */
export const SKIP_GLOBAL_RESILIENCE_HANDLING = new HttpContextToken<boolean>(() => false);

/**
 * Converte o cabeçalho `Retry-After` (segundos ou data HTTP) em milissegundos.
 * Retorna `null` quando ausente ou inválido.
 */
export function parseRetryAfterMs(value: string | null, now: number = Date.now()): number | null {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    return null;
  }
  if (DIGITS_ONLY_REGEX.test(trimmed)) {
    return Number(trimmed) * SECOND_MS;
  }
  const dateMs = Date.parse(trimmed);
  return Number.isNaN(dateMs) ? null : Math.max(0, dateMs - now);
}

/**
 * Observa (sem alterar) as respostas da API para alimentar o aviso de status: status 0, 429, 503 e 5xx.
 * Não classifica assets nem i18n. O erro original é sempre relançado.
 */
export const resilienceInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isTargetApiUrl(req.url, inject(API_BASE_URL))) {
    return next(req);
  }

  const network = inject(NetworkStatusService);
  const resilience = inject(ResilienceService);
  const skipGlobalHandling = req.context.get(SKIP_GLOBAL_RESILIENCE_HANDLING);

  return next(req).pipe(
    tap({
      next: (event) => {
        if (event instanceof HttpResponse) {
          network.registerApiSuccess();
        }
      },
      error: (error: unknown) => {
        if (!(error instanceof HttpErrorResponse)) {
          return;
        }
        if (error.status === 0) {
          network.registerNetworkFailure();
          return;
        }
        if (skipGlobalHandling) {
          return;
        }
        if (error.status === HTTP_TOO_MANY_REQUESTS) {
          network.registerRateLimit(parseRetryAfterMs(error.headers?.get('Retry-After') ?? null));
        } else if (error.status === HTTP_SERVICE_UNAVAILABLE) {
          network.registerMaintenance();
        } else if (error.status >= 500) {
          resilience.registerServerError(error.status);
        }
      },
    }),
  );
};
