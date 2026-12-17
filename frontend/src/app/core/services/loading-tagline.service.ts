import { inject, Injectable, InjectionToken } from '@angular/core';
import { I18nService } from './i18n.service';
import {
  LOADING_TAGLINE_DATE_KEY_PREFIX,
  resolveLoadingTaglineKeys,
} from './loading-taglines.config';

/** Relógio do sorteio de frases do loading (substituível nos testes). */
export const LOADING_TAGLINE_CLOCK = new InjectionToken<() => Date>('LOADING_TAGLINE_CLOCK', {
  providedIn: 'root',
  factory: () => () => new Date(),
});

/** Fonte de aleatoriedade (0 <= n < 1) do sorteio de frases do loading (substituível nos testes). */
export const LOADING_TAGLINE_RANDOM = new InjectionToken<() => number>('LOADING_TAGLINE_RANDOM', {
  providedIn: 'root',
  factory: () => () => Math.random(),
});

/** Sorteia a frase de apoio do loading entre as do dia, do mês, da temporada ativa ou as padrão. */
@Injectable({ providedIn: 'root' })
export class LoadingTaglineService {
  private readonly clock = inject(LOADING_TAGLINE_CLOCK);
  private readonly random = inject(LOADING_TAGLINE_RANDOM);
  private readonly i18n = inject(I18nService);

  /** Devolve a chave i18n (namespace `ui`) de uma frase da temporada vigente. */
  pickTaglineKey(): string {
    const keys = resolveLoadingTaglineKeys(
      this.clock(),
      this.i18n.uiKeysMatching(LOADING_TAGLINE_DATE_KEY_PREFIX),
    );
    const index = Math.min(Math.floor(this.random() * keys.length), keys.length - 1);
    return keys[index];
  }
}
