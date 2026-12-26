import { computed, effect, inject, Injectable, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { UserProfileDto } from '../models';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { isStorageUserId, resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import { USER_PROFILE_ENCRYPTED_CACHE_KEY } from '../storage/storage-keys.constants';
import { StorageScopeService } from '../storage/storage-scope.service';
import { BaseStateService } from './base-state.service';
import { AuthService } from './auth.service';
import { ProfileApiService } from './profile-api.service';

/**
 * Nome base do cache cifrado do perfil; a chave gravada leva sempre o sufixo da conta (nunca o do visitante). A chave
 * sem sufixo, anterior ao escopo, é descartada: o custo de refazer o cache é uma consulta.
 */
export { USER_PROFILE_ENCRYPTED_CACHE_KEY };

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
  /** Conta cujo perfil está carregado ou em carregamento. */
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
  private readonly scope = inject(StorageScopeService);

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

  /** Muda a cada limpeza da memória; uma leitura iniciada antes dela é descartada. */
  private memoryEpoch = 0;
  /** Numera gravações e remoções do cache, na ordem em que foram pedidas. */
  private writeSequence = 0;
  /** Por chave, o número da última gravação feita ou remoção: nada mais antigo que isso é gravado. */
  private readonly supersededUpTo = new Map<string, number>();

  /**
   * Reage à sessão: carrega o perfil quando autenticado; ao perder a autenticação, apaga o cache só da conta que estava
   * carregada; na troca direta de conta, limpa só a memória.
   */
  constructor() {
    super(INITIAL_STATE);
    this.storageRepository.remove(USER_PROFILE_ENCRYPTED_CACHE_KEY, 'local');

    effect(() => {
      const authenticated = this.auth.isAuthenticated();
      this.auth.user();
      untracked(() => {
        if (authenticated) {
          void this.ensureLoadedAsync();
          return;
        }
        const { loadedUserId } = this.stateSignal();
        this.resetMemory();
        if (loadedUserId !== null) {
          this.removeStoredCache(loadedUserId);
        }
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
   * após uma atualização bem-sucedida em `/profile`. Sem sessão autenticada, não faz nada.
   */
  async updateCachedProfile(profile: UserProfileDto): Promise<void> {
    const currentUserId = this.resolveCurrentUserId();
    if (currentUserId === null || !this.auth.isAuthenticated()) {
      return;
    }
    const nick = profile.displayName?.trim() ?? '';
    this.setState({
      profile,
      displayName: nick.length > 0 ? nick : null,
      loadState: 'loaded',
      loadedUserId: currentUserId,
      checklistDefaultsHydrated: true,
    });
    await this.writeEncryptedCache(currentUserId, profile);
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
   * Logout ou exclusão de conta: limpa a memória e apaga o cache cifrado da conta carregada ou, sem ela, da última
   * confirmada. Os caches de outras contas ficam.
   */
  clearCache(): void {
    const accountId = this.stateSignal().loadedUserId ?? this.scope.lastUserId;
    this.resetMemory();
    if (accountId !== null) {
      this.removeStoredCache(accountId);
    }
  }

  /**
   * Garante perfil carregado (do cache em memória, do cache criptografado no navegador
   * ou via API quando ausente). Sem sessão autenticada, resolve com `null`.
   */
  ensureLoadedAsync(options?: EnsureProfileLoadedOptions): Promise<UserProfileDto | null> {
    const currentUserId = this.resolveCurrentUserId();
    if (currentUserId === null || !this.auth.isAuthenticated()) {
      return Promise.resolve(null);
    }

    // Troca direta de conta: o que está em memória (ou a caminho) não é desta.
    const loadedUserId = this.stateSignal().loadedUserId;
    if (loadedUserId !== null && loadedUserId !== currentUserId) {
      this.resetMemory();
    }

    if (this.loadPromise) {
      return this.loadPromise;
    }

    const { loadState, profile } = this.stateSignal();
    if (!options?.forceRefresh) {
      if (loadState === 'loaded' && loadedUserId === currentUserId) {
        return Promise.resolve(profile);
      }
      if (loadState === 'error' && !options?.retryOnError) {
        return Promise.resolve(null);
      }
    }

    const epoch = this.memoryEpoch;
    const shouldTryEncryptedCache = !options?.forceRefresh && this.hasStoredCache(currentUserId);

    this.setState({ loadState: 'loading', loadedUserId: currentUserId });
    const load = shouldTryEncryptedCache
      ? this.loadFromEncryptedCacheOrApi(currentUserId, epoch)
      : this.fetchAndCacheFromApi(currentUserId, epoch);

    const tracked = load.finally(() => {
      // Uma carga descartada não pode soltar a que veio depois dela.
      if (this.loadPromise === tracked) {
        this.loadPromise = null;
      }
    });
    this.loadPromise = tracked;

    return tracked;
  }

  /** Tenta o cache cifrado do usuário e, se estiver ausente ou inválido, descarta-o e consulta a API. */
  private async loadFromEncryptedCacheOrApi(
    currentUserId: number,
    epoch: number,
  ): Promise<UserProfileDto | null> {
    const cached = await this.readEncryptedCache(currentUserId);
    if (this.isStale(currentUserId, epoch)) {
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

    this.removeStoredCache(currentUserId);
    return this.fetchAndCacheFromApi(currentUserId, epoch);
  }

  /** Consulta o perfil na API e atualiza o estado e o cache cifrado; ignora o resultado se a sessão mudou no caminho. */
  private async fetchAndCacheFromApi(
    currentUserId: number,
    epoch: number,
  ): Promise<UserProfileDto | null> {
    try {
      const fetched = await firstValueFrom(this.profileApi.getProfile());
      if (this.isStale(currentUserId, epoch)) {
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
        await this.writeEncryptedCache(currentUserId, fetched);
        return fetched;
      }

      this.setState({
        profile: null,
        displayName: null,
        loadState: 'loaded',
        loadedUserId: currentUserId,
        checklistDefaultsHydrated: true,
      });
      this.removeStoredCache(currentUserId);
      return null;
    } catch {
      if (!this.isStale(currentUserId, epoch)) {
        this.setState({ loadState: 'error' });
      }
      return null;
    }
  }

  /** ID do usuário da sessão, ou `null` quando indisponível. */
  private resolveCurrentUserId(): number | null {
    const id = this.auth.user()?.id;
    return isStorageUserId(id) ? id : null;
  }

  /** Confirma que a sessão segue autenticada e é do usuário esperado. */
  private isSameAuthenticatedUser(expectedUserId: number): boolean {
    return this.auth.isAuthenticated() && this.resolveCurrentUserId() === expectedUserId;
  }

  /** `true` quando a memória foi limpa ou a sessão mudou desde o início da leitura. */
  private isStale(userId: number, epoch: number): boolean {
    return epoch !== this.memoryEpoch || !this.isSameAuthenticatedUser(userId);
  }

  private resetMemory(): void {
    this.memoryEpoch += 1;
    this.loadPromise = null;
    this.resetState(INITIAL_STATE);
  }

  private cacheKey(userId: number): string {
    return resolveScopedStorageKey(USER_PROFILE_ENCRYPTED_CACHE_KEY, userId);
  }

  /** Indica se há cache cifrado do perfil da conta no `localStorage`. */
  private hasStoredCache(userId: number): boolean {
    return this.storageRepository.keys('local').includes(this.cacheKey(userId));
  }

  /** Lê o cache cifrado e o devolve só se for do usuário esperado e válido, sempre sem respostas padrão. */
  private async readEncryptedCache(expectedUserId: number): Promise<UserProfileDto | null> {
    const payload = await this.storageRepository.getEncrypted<UserProfileEncryptedCachePayload>(
      this.cacheKey(expectedUserId),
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

  /**
   * Grava o perfil no cache cifrado, sem as respostas padrão do checklist. A gravação é descartada se, durante a
   * cifra, o cache foi apagado ou recebeu algo pedido depois, a sessão deixou de ser a da conta ou a conta foi excluída.
   */
  private async writeEncryptedCache(userId: number, profile: UserProfileDto): Promise<void> {
    const key = this.cacheKey(userId);
    const sequence = ++this.writeSequence;
    const payload: UserProfileEncryptedCachePayload = {
      userId,
      profile: withoutChecklistDefaults(profile),
      cachedAt: new Date().toISOString(),
    };
    const canWrite = (): boolean => {
      if (
        sequence <= (this.supersededUpTo.get(key) ?? 0) ||
        this.scope.isPurged(userId) ||
        !this.isSameAuthenticatedUser(userId)
      ) {
        return false;
      }
      this.supersededUpTo.set(key, sequence);
      return true;
    };
    await this.storageRepository.setEncrypted(key, payload, { canWrite }, 'local');
  }

  /** Apaga o cache cifrado da conta; gravações pendentes mais antigas dele são descartadas. */
  private removeStoredCache(userId: number): void {
    const key = this.cacheKey(userId);
    this.supersededUpTo.set(key, ++this.writeSequence);
    this.storageRepository.remove(key, 'local');
  }
}
