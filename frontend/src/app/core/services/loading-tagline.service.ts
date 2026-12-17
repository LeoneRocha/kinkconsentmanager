import { inject, Injectable, InjectionToken } from '@angular/core';
import { I18nService } from './i18n.service';
import { StorageService } from './storage.service';
import {
  LOADING_TAGLINE_BAG_STORAGE_KEY,
  LOADING_TAGLINE_DATE_KEY_PREFIX,
  parseTaglineBagState,
  pickFromBag,
  resolveLoadingTaglineKeys,
  TaglineBagState,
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

/**
 * Sorteia uma chave pelo "saco embaralhado" (`pickFromBag`): passa por todas as frases do pool sem repetir
 * antes de recomeçar. O estado fica em `localStorage` (persiste entre recarregamentos). Storage indisponível,
 * bloqueado ou com valor inválido: começa um ciclo novo, sem lançar erro.
 */
export function pickAndRemember(
  storage: StorageService,
  storageKey: string,
  keys: readonly string[],
  random: () => number,
): string {
  let state: TaglineBagState;
  try {
    state = parseTaglineBagState(storage.getLocal<unknown>(storageKey));
  } catch {
    state = parseTaglineBagState(null);
  }
  const result = pickFromBag(keys, state, random);
  try {
    storage.setLocal(storageKey, result.state);
  } catch {
    // Storage indisponível: o sorteio segue sem memória do ciclo.
  }
  return result.picked;
}

/** Sorteia a frase de apoio do loading entre as do dia, do mês, da temporada ativa ou as padrão. */
@Injectable({ providedIn: 'root' })
export class LoadingTaglineService {
  private readonly clock = inject(LOADING_TAGLINE_CLOCK);
  private readonly random = inject(LOADING_TAGLINE_RANDOM);
  private readonly i18n = inject(I18nService);
  private readonly storage = inject(StorageService);

  /** Devolve a chave i18n (namespace `ui`) de uma frase da temporada vigente. */
  pickTaglineKey(): string {
    const keys = resolveLoadingTaglineKeys(
      this.clock(),
      this.i18n.uiKeysMatching(LOADING_TAGLINE_DATE_KEY_PREFIX),
    );
    return pickAndRemember(this.storage, LOADING_TAGLINE_BAG_STORAGE_KEY, keys, this.random);
  }
}
