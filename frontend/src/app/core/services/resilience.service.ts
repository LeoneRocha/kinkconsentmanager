import { inject, Injectable, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';
import { APP_ROUTE_COMMANDS, APP_ROUTE_URLS } from '../routes';
import { StorageService } from './storage.service';

/** Chave (sessão) da trava anti-loop: instante do último redirecionamento para `/error`. */
export const FATAL_REDIRECT_STORAGE_KEY = 'kcm_fatal_redirect_at_v1';

const ERROR_CODE_PREFIX = 'KCM';
const RANDOM_PART_LENGTH = 6;
const BASE36 = 36;

/** Gera `KCM-<base36 timestamp>-<aleatório>`: sem PII e sem mensagem de erro. */
export function createFatalErrorCode(now: number = Date.now()): string {
  const bytes = new Uint8Array(RANDOM_PART_LENGTH);
  globalThis.crypto.getRandomValues(bytes);
  const random = Array.from(bytes, (b) => (b % BASE36).toString(BASE36))
    .join('')
    .toUpperCase();
  return `${ERROR_CODE_PREFIX}-${now.toString(BASE36).toUpperCase()}-${random}`;
}

/**
 * Detecta falhas graves (exceções não tratadas e 5xx repetidos) com janela deslizante e leva o usuário a
 * `/error?code=KCM-...` no máximo uma vez por `fatalRedirectWindowMs`. Não conta nada já estando em `/error`.
 */
@Injectable({ providedIn: 'root' })
export class ResilienceService {
  private readonly config = inject(UI_BEHAVIOR_CONFIG).resilience;
  private readonly storage = inject(StorageService);
  /** Router resolvido sob demanda: evita dependência circular com o `ErrorHandler`. */
  private readonly injector = inject(Injector);

  private unhandledTimestamps: number[] = [];
  private serverErrorTimestamps: number[] = [];

  /** Registra uma exceção não tratada (o conteúdo do erro é ignorado de propósito). */
  registerUnhandledError(_error: unknown): void {
    this.register(
      'unhandled',
      this.config.fatalUnhandledErrorThreshold,
      this.config.fatalUnhandledErrorWindowMs,
    );
  }

  /** Registra uma resposta 5xx (exceto 503, tratada como manutenção). */
  registerServerError(status: number): void {
    if (status < 500 || status > 599 || status === 503) {
      return;
    }
    this.register(
      'server',
      this.config.fatalServerErrorThreshold,
      this.config.fatalServerErrorWindowMs,
    );
  }

  private register(kind: 'unhandled' | 'server', threshold: number, windowMs: number): void {
    const router = this.injector.get(Router);
    if (this.isOnErrorPage(router.url)) {
      return;
    }

    const now = Date.now();
    const current = (kind === 'unhandled' ? this.unhandledTimestamps : this.serverErrorTimestamps)
      .filter((at) => now - at < windowMs)
      .concat(now);
    if (kind === 'unhandled') {
      this.unhandledTimestamps = current;
    } else {
      this.serverErrorTimestamps = current;
    }

    if (current.length < threshold) {
      return;
    }

    this.unhandledTimestamps = [];
    this.serverErrorTimestamps = [];
    this.redirectOnce(router, now);
  }

  private redirectOnce(router: Router, now: number): void {
    const last = this.storage.convenience.session.getNumber(FATAL_REDIRECT_STORAGE_KEY);
    if (last !== null && now - last < this.config.fatalRedirectWindowMs) {
      return;
    }
    this.storage.convenience.session.setNumber(FATAL_REDIRECT_STORAGE_KEY, now);
    router
      .navigate(APP_ROUTE_COMMANDS.error as string[], {
        queryParams: { code: createFatalErrorCode(now) },
      })
      .catch(() => undefined);
  }

  private isOnErrorPage(url: string): boolean {
    const path = url.split(/[?#]/)[0] ?? '';
    return path === APP_ROUTE_URLS.error;
  }
}
