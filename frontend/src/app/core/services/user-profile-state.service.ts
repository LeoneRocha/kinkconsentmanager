import { computed, effect, inject, Injectable, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BaseStateService } from './base-state.service';
import { AuthService } from './auth.service';
import { ProfileApiService } from './profile-api.service';

interface UserProfilePublicState {
  readonly displayName: string | null;
  readonly loadState: 'idle' | 'loading' | 'loaded' | 'error';
}

const INITIAL_STATE: UserProfilePublicState = {
  displayName: null,
  loadState: 'idle',
};

/**
 * Cache reativo do Nome de exibição / Nick do perfil autenticado.
 * Expõe `publicDisplayName` (nick com fallback para login) para shell, export e atribuição.
 */
@Injectable({ providedIn: 'root' })
export class UserProfileStateService extends BaseStateService<UserProfilePublicState> {
  private readonly auth = inject(AuthService);
  private readonly profileApi = inject(ProfileApiService);

  readonly displayName = this.select('displayName');

  /**
   * Nome público: DisplayName do perfil quando existir; senão login da conta.
   */
  readonly publicDisplayName = computed(() => {
    const nick = this.displayName()?.trim();
    if (nick) {
      return nick;
    }
    return this.auth.user()?.login?.trim() ?? '';
  });

  private loadPromise: Promise<void> | null = null;

  constructor() {
    super(INITIAL_STATE);

    effect(() => {
      const authenticated = this.auth.isAuthenticated();
      untracked(() => {
        if (authenticated) {
          void this.ensureLoadedAsync();
          return;
        }
        this.loadPromise = null;
        this.resetState(INITIAL_STATE);
      });
    });
  }

  /**
   * Atualiza o nick em memória após upsert bem-sucedido na página de perfil.
   */
  setDisplayName(displayName: string): void {
    const trimmed = displayName.trim();
    this.setState({
      displayName: trimmed.length > 0 ? trimmed : null,
      loadState: 'loaded',
    });
  }

  /**
   * Garante perfil carregado (ou 404 tratado) antes de export/prévia.
   * Sem sessão autenticada, resolve imediatamente.
   */
  ensureLoadedAsync(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      return Promise.resolve();
    }

    const { loadState } = this.stateSignal();
    if (loadState === 'loaded' || loadState === 'error') {
      return Promise.resolve();
    }

    if (this.loadPromise) {
      return this.loadPromise;
    }

    this.setState({ loadState: 'loading' });
    this.loadPromise = firstValueFrom(this.profileApi.getProfile())
      .then((profile) => {
        const nick = profile?.displayName?.trim() ?? '';
        this.setState({
          displayName: nick.length > 0 ? nick : null,
          loadState: 'loaded',
        });
      })
      .catch(() => {
        this.setState({ loadState: 'error' });
      })
      .finally(() => {
        this.loadPromise = null;
      });

    return this.loadPromise;
  }
}
