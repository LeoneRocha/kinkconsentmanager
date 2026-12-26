import { inject, Injectable, signal } from '@angular/core';
import { StorageService } from '../services/storage.service';
import { isStorageUserId } from './storage-key-scope.helper';
import { SESSION_HINT_STORAGE_KEY, STORAGE_SCOPE_HINT_KEY } from './storage-keys.constants';

/** Como encerrar o escopo da conta. */
export interface StorageScopeDeactivation {
  /** Remove o id persistido; `false` quando ele pode ser de outra aba ou a sessão ainda pode voltar. */
  readonly forgetHint: boolean;
  /** Mantém as preferências da conta indicada (boot sem resposta do servidor). */
  readonly keepPreferenceScope: boolean;
}

/**
 * Identidade que define o sufixo das chaves do navegador. Só o `AuthService` escreve; os demais leem.
 * Injeta apenas o `StorageService` para não criar ciclo com autenticação, idioma e preferências.
 */
@Injectable({ providedIn: 'root' })
export class StorageScopeService {
  private readonly storage = inject(StorageService);
  private readonly userIdSignal = signal<number | null>(null);
  private readonly preferenceUserIdSignal = signal<number | null>(this.readHint());
  private readonly preferenceListeners: (() => void)[] = [];
  private readonly purgedUserIds = new Set<number>();
  private lastConfirmedUserId: number | null = null;

  /** Conta confirmada pelo servidor; é a que vale para dados sensíveis. */
  readonly userId = this.userIdSignal.asReadonly();
  /** Conta confirmada ou, antes disso, a indicada pelo id persistido. */
  readonly preferenceUserId = this.preferenceUserIdSignal.asReadonly();

  /** Última conta confirmada nesta execução; continua disponível depois de `deactivate`. */
  get lastUserId(): number | null {
    return this.lastConfirmedUserId;
  }

  activate(userId: number): void {
    if (!isStorageUserId(userId)) {
      return;
    }

    this.purgedUserIds.delete(userId);
    this.lastConfirmedUserId = userId;
    this.userIdSignal.set(userId);
    this.storage.setLocal(STORAGE_SCOPE_HINT_KEY, userId);
    this.changePreferenceUser(userId);
  }

  deactivate(options: StorageScopeDeactivation): void {
    this.userIdSignal.set(null);
    if (options.forgetHint) {
      this.storage.removeLocal(STORAGE_SCOPE_HINT_KEY);
    }
    if (!options.keepPreferenceScope) {
      this.changePreferenceUser(null);
    }
  }

  /** Avisa de forma síncrona quando `preferenceUserId` muda. */
  onPreferenceScopeChange(listener: () => void): void {
    this.preferenceListeners.push(listener);
  }

  /** Marca a conta cujos dados foram apagados e remove o id persistido, se for o dela. */
  markPurged(userId: number): void {
    this.purgedUserIds.add(userId);
    if (this.storage.getLocal<unknown>(STORAGE_SCOPE_HINT_KEY) === userId) {
      this.storage.removeLocal(STORAGE_SCOPE_HINT_KEY);
    }
  }

  isPurged(userId: number): boolean {
    return this.purgedUserIds.has(userId);
  }

  private changePreferenceUser(userId: number | null): void {
    if (this.preferenceUserIdSignal() === userId) {
      return;
    }

    this.preferenceUserIdSignal.set(userId);
    for (const listener of this.preferenceListeners) {
      listener();
    }
  }

  private readHint(): number | null {
    if (this.storage.getLocal<boolean>(SESSION_HINT_STORAGE_KEY) !== true) {
      return null;
    }

    const hint = this.storage.getLocal<unknown>(STORAGE_SCOPE_HINT_KEY);
    if (isStorageUserId(hint)) {
      return hint;
    }
    if (hint !== null) {
      this.storage.removeLocal(STORAGE_SCOPE_HINT_KEY);
    }
    return null;
  }
}
