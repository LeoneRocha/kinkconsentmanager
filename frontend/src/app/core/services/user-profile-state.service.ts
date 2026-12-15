import { computed, effect, inject, Injectable, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { UserProfileDto } from '../models';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { BaseStateService } from './base-state.service';
import { AuthService } from './auth.service';
import { ProfileApiService } from './profile-api.service';

/** Chave de `localStorage` do cache cifrado do perfil. */
export const USER_PROFILE_ENCRYPTED_CACHE_KEY = 'kcm_user_profile_cache_enc_v1';

/** Estados do carregamento do perfil. */
export type UserProfileLoadState = 'idle' | 'loading' | 'loaded' | 'error';

/** Conteúdo do cache cifrado: perfil sem respostas padrão, dono do cache e data da gravação. */
export interface UserProfileEncryptedCachePayload {
  readonly userId: number;
  /** Perfil em cache, ou `null`. */
  readonly profile: UserProfileDto;
  readonly cachedAt: string;
}

/** Opções de `ensureLoadedAsync`: forçar nova consulta à API e repetir a tentativa após erro. */
export interface EnsureProfileLoadedOptions {
  readonly forceRefresh?: boolean;
  readonly retryOnError?: boolean;
}

/** Estado reativo do cache do perfil. */
interface UserProfileCacheState {
  readonly profile: UserProfileDto | null;
  /** Nick do perfil, ou `null` quando vazio. */
  readonly displayName: string | null;
  /** Estado atual do carregamento. */
  readonly loadState: UserProfileLoadState;
  readonly loadedUserId: number | null;
  /** Indica se o perfil veio da API e, portanto, traz as respostas padrão do checklist. */
  readonly checklistDefaultsHydrated: boolean;
}

/** Estado inicial, sem perfil carregado. */
const INITIAL_STATE: UserProfileCacheState = {
  profile: null,
  displayName: null,
  loadState: 'idle',
  loadedUserId: null,
  checklistDefaultsHydrated: false,
};

/** Versão mutável de `UserProfileDto`, usada para remover campos antes de gravar. */
type MutableProfile = { -readonly [K in keyof UserProfileDto]: UserProfileDto[K] };

/** Remove as respostas padrão do checklist (dado sensível) antes de qualquer persistência. */
function withoutChecklistDefaults(profile: UserProfileDto): UserProfileDto {
  if (profile.checklistDefaults === undefined) {
    return profile;
  }
  const clone: MutableProfile = { ...profile };
  delete clone.checklistDefaults;
  return clone;
}

/** Valida a forma mínima de um perfil lido do cache cifrado. */
function isValidUserProfileDto(value: unknown): value is UserProfileDto {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record['id'] === 'number' &&
    typeof record['displayName'] === 'string' &&
    Array.isArray(record['roles']) &&
    Array.isArray(record['relationshipTypes']) &&
    Array.isArray(record['locations']) &&
    Array.isArray(record['interestCategories']) &&
    typeof record['painTolerance'] === 'string' &&
    typeof record['theoreticalExperience'] === 'string' &&
    typeof record['practicalExperience'] === 'string' &&
    typeof record['accountKind'] === 'string' &&
    typeof record['planTier'] === 'string'
  );
}

/**
 * Cache reativo em memória (Angular Signals) e no navegador (AES-GCM via `localStorage`)
 * para os dados do perfil autenticado (`UserProfileDto`).
 * Expõe `publicDisplayName` (nick com fallback para login) e evita consultas repetidas à API.
 */
@Injectable({ providedIn: 'root' })
export class UserProfileStateService extends BaseStateService<UserProfileCacheState> {
  private readonly auth = inject(AuthService);
  private readonly profileApi = inject(ProfileApiService);
  private readonly storageRepository = inject(BROWSER_STORAGE_REPOSITORY_TOKEN);

  readonly profile = this.select('profile');
  readonly displayName = this.select('displayName');
  readonly loadState = this.select('loadState');
  readonly checklistDefaultsHydrated = this.select('checklistDefaultsHydrated');
  /** Indica perfil carregado. */
  readonly isLoaded = computed(() => this.loadState() === 'loaded');
  /** Indica carregamento em andamento. */
  readonly isLoading = computed(() => this.loadState() === 'loading');
  /** Indica falha no último carregamento. */
  readonly hasError = computed(() => this.loadState() === 'error');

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

  /** Carregamento em curso, reaproveitado por chamadas concorrentes. */
  private loadPromise: Promise<UserProfileDto | null> | null = null;

  /** Reage à sessão: limpa o cache ao sair ou ao trocar de usuário e carrega o perfil quando autenticado. */
  constructor() {
    super(INITIAL_STATE);

    effect(() => {
      const authenticated = this.auth.isAuthenticated();
      const userId = this.auth.user()?.id ?? null;
      untracked(() => {
        if (!authenticated) {
          this.clearCache();
          return;
        }
        const loadedUserId = this.stateSignal().loadedUserId;
        if (loadedUserId !== null && userId !== null && loadedUserId !== userId) {
          this.clearCache();
        }
        void this.ensureLoadedAsync();
      });
    });
  }

  /**
   * Dispara o carregamento assíncrono do perfil logo após o login para aquecer
   * o cache em memória e o cache criptografado no navegador.
   */
  prefetchOnLoginAsync(): Promise<UserProfileDto | null> {
    return this.ensureLoadedAsync();
  }

  /**
   * Atualiza os caches em memória e criptografado no navegador com o retorno da API
   * após uma atualização bem-sucedida em `/profile`.
   */
  async updateCachedProfile(profile: UserProfileDto): Promise<void> {
    const currentUserId = this.resolveCurrentUserId() ?? this.stateSignal().loadedUserId;
    const nick = profile.displayName?.trim() ?? '';
    this.setState({
      profile,
      displayName: nick.length > 0 ? nick : null,
      loadState: 'loaded',
      loadedUserId: currentUserId,
      checklistDefaultsHydrated: true,
    });
    if (currentUserId !== null) {
      await this.writeEncryptedCache(currentUserId, profile);
    }
  }

  /**
   * Atualiza o nick em memória após upsert bem-sucedido ou atualização pontual.
   */
  setDisplayName(displayName: string): void {
    const trimmed = displayName.trim();
    const currentProfile = this.stateSignal().profile;
    this.setState({
      displayName: trimmed.length > 0 ? trimmed : null,
      loadState: 'loaded',
      ...(currentProfile ? { profile: { ...currentProfile, displayName: trimmed } } : {}),
    });
  }

  /**
   * Limpa os caches em memória e criptografado no navegador (logout ou exclusão de conta).
   */
  clearCache(): void {
    this.loadPromise = null;
    this.resetState(INITIAL_STATE);
    this.removeStoredCache();
  }

  /**
   * Garante perfil carregado (do cache em memória, do cache criptografado no navegador
   * ou via API quando ausente). Sem sessão autenticada, resolve com `null`.
   */
  ensureLoadedAsync(options?: EnsureProfileLoadedOptions): Promise<UserProfileDto | null> {
    if (!this.auth.isAuthenticated()) {
      return Promise.resolve(null);
    }

    if (!options?.forceRefresh && this.loadPromise) {
      return this.loadPromise;
    }

    const currentUserId = this.resolveCurrentUserId();
    const { loadState, loadedUserId, profile } = this.stateSignal();

    if (!options?.forceRefresh) {
      if (loadState === 'loaded' && loadedUserId === currentUserId) {
        return Promise.resolve(profile);
      }
      if (loadState === 'error' && !options?.retryOnError) {
        return Promise.resolve(null);
      }
    }

    if (this.loadPromise) {
      return this.loadPromise;
    }

    const shouldTryEncryptedCache =
      !options?.forceRefresh && currentUserId !== null && this.hasStoredCache();

    this.setState({ loadState: 'loading' });
    const pending = shouldTryEncryptedCache
      ? this.loadFromEncryptedCacheOrApi(currentUserId)
      : this.fetchAndCacheFromApi(currentUserId);

    this.loadPromise = pending.finally(() => {
      this.loadPromise = null;
    });

    return this.loadPromise;
  }

  /** Tenta o cache cifrado do usuário e, se estiver ausente ou inválido, descarta-o e consulta a API. */
  private async loadFromEncryptedCacheOrApi(currentUserId: number): Promise<UserProfileDto | null> {
    const cached = await this.readEncryptedCache(currentUserId);
    if (!this.isSameAuthenticatedUser(currentUserId)) {
      return null;
    }
    if (cached) {
      const nick = cached.displayName?.trim() ?? '';
      this.setState({
        profile: cached,
        displayName: nick.length > 0 ? nick : null,
        loadState: 'loaded',
        loadedUserId: currentUserId,
        checklistDefaultsHydrated: false,
      });
      return cached;
    }

    this.removeStoredCache();
    return this.fetchAndCacheFromApi(currentUserId);
  }

  /** Consulta o perfil na API e atualiza o estado e o cache cifrado; ignora o resultado se o usuário mudou no caminho. */
  private async fetchAndCacheFromApi(currentUserId: number | null): Promise<UserProfileDto | null> {
    try {
      const fetched = await firstValueFrom(this.profileApi.getProfile());
      if (!this.isSameAuthenticatedUser(currentUserId)) {
        return null;
      }

      if (fetched !== null) {
        const nick = fetched.displayName?.trim() ?? '';
        this.setState({
          profile: fetched,
          displayName: nick.length > 0 ? nick : null,
          loadState: 'loaded',
          loadedUserId: currentUserId,
          checklistDefaultsHydrated: true,
        });
        if (currentUserId !== null) {
          await this.writeEncryptedCache(currentUserId, fetched);
        }
        return fetched;
      }

      this.setState({
        profile: null,
        displayName: null,
        loadState: 'loaded',
        loadedUserId: currentUserId,
        checklistDefaultsHydrated: true,
      });
      this.removeStoredCache();
      return null;
    } catch {
      if (this.isSameAuthenticatedUser(currentUserId)) {
        this.setState({ loadState: 'error' });
      }
      return null;
    }
  }

  /** ID do usuário autenticado, ou `null` quando indisponível. */
  private resolveCurrentUserId(): number | null {
    const id = this.auth.user()?.id;
    return typeof id === 'number' && Number.isFinite(id) ? id : null;
  }

  /** Confirma que a sessão segue autenticada e é do usuário esperado. */
  private isSameAuthenticatedUser(expectedUserId: number | null): boolean {
    if (!this.auth.isAuthenticated()) {
      return false;
    }
    if (expectedUserId === null) {
      return true;
    }
    return this.resolveCurrentUserId() === expectedUserId;
  }

  /** Indica se há cache cifrado do perfil no `localStorage`. */
  private hasStoredCache(): boolean {
    return this.storageRepository.keys('local').includes(USER_PROFILE_ENCRYPTED_CACHE_KEY);
  }

  /** Lê o cache cifrado e o devolve só se for do usuário esperado e válido, sempre sem respostas padrão. */
  private async readEncryptedCache(expectedUserId: number): Promise<UserProfileDto | null> {
    const payload = await this.storageRepository.getEncrypted<UserProfileEncryptedCachePayload>(
      USER_PROFILE_ENCRYPTED_CACHE_KEY,
      'local',
    );
    if (
      !payload ||
      typeof payload !== 'object' ||
      payload.userId !== expectedUserId ||
      !isValidUserProfileDto(payload.profile)
    ) {
      return null;
    }
    return withoutChecklistDefaults(payload.profile);
  }

  /** Grava o perfil no cache cifrado, sem as respostas padrão do checklist. */
  private async writeEncryptedCache(userId: number, profile: UserProfileDto): Promise<void> {
    const payload: UserProfileEncryptedCachePayload = {
      userId,
      profile: withoutChecklistDefaults(profile),
      cachedAt: new Date().toISOString(),
    };
    await this.storageRepository.setEncrypted(
      USER_PROFILE_ENCRYPTED_CACHE_KEY,
      payload,
      undefined,
      'local',
    );
  }

  /** Remove o cache cifrado do perfil. */
  private removeStoredCache(): void {
    this.storageRepository.remove(USER_PROFILE_ENCRYPTED_CACHE_KEY, 'local');
  }
}
