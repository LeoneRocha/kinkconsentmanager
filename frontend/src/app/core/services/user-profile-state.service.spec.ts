import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { UserProfileDto } from '../models';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import {
  AuthService,
  CRYPTO_KEY_STORE_TOKEN,
  CryptoService,
  ICryptoKeyStore,
  USER_PROFILE_ENCRYPTED_CACHE_KEY,
  UserProfileStateService,
} from './index';

const MOCK_PROFILE: UserProfileDto = {
  id: 9,
  displayName: 'Senhor Leo',
  roles: ['switch'],
  painTolerance: 'medium',
  theoreticalExperience: 'none',
  theoreticalExperienceYears: null,
  practicalExperience: 'none',
  practicalExperienceYears: null,
  relationshipTypes: [{ kind: 'custom', customText: 'Acordo reservado' }],
  locations: [{ kind: 'private', customText: null }],
  interestCategories: [{ kind: 'bondage', customText: null }],
  accountKind: 'General',
  planTier: 'Free',
  createdAt: '2026-12-05T12:00:00.000Z',
  updatedAt: '2026-12-05T12:00:00.000Z',
  includeProfileInShareByDefault: true,
};

const cacheKey = (userId: number): string =>
  resolveScopedStorageKey(USER_PROFILE_ENCRYPTED_CACHE_KEY, userId);

const PROFILE_API_URL = '/api/v1/profile';

/** A descriptografia do cache corre fora do ciclo de ticks: espera o GET aparecer, sem afrouxar o único pedido. */
const waitForProfileRequest = async (): Promise<TestRequest> => {
  const http = TestBed.inject(HttpTestingController);
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const pending = http.match(PROFILE_API_URL);
    if (pending.length > 0) {
      expect(pending).toHaveLength(1);
      const request = pending[0];
      if (!request) {
        throw new Error(
          `Expected one matching request for criteria "Match URL: ${PROFILE_API_URL}"`,
        );
      }
      return request;
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve);
    });
  }
  return http.expectOne(PROFILE_API_URL);
};

describe('UserProfileStateService', () => {
  let persistedStoreKey: CryptoKey | null;
  let sharedKeyStoreMock: ICryptoKeyStore;

  const configureModule = (): void => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: CRYPTO_KEY_STORE_TOKEN, useValue: sharedKeyStoreMock },
      ],
    });
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    persistedStoreKey = null;
    sharedKeyStoreMock = {
      getKey: jest.fn(async () => persistedStoreKey),
      saveKey: jest.fn(async (key: CryptoKey) => {
        persistedStoreKey = key;
      }),
    };
    configureModule();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  function seedAuthenticatedSession(userId = 1, login = 'senhorleo'): void {
    const authService = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    authService.login({ loginOrEmail: login, password: 'Strong@123' }).subscribe();
    http.expectOne('/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: {
          id: userId,
          login,
          isActive: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
        accessToken: 'token',
        expiresAtUtc: new Date(Date.now() + 60_000).toISOString(),
      },
    });
  }

  // Cenário: Sessão autenticada sem perfil salvo (404).
  // Objetivo: publicDisplayName cai no login e nenhum cache criptografado é gravado no navegador.
  it('should fall back to login and avoid persisting encrypted cache when profile is missing (404)', async () => {
    seedAuthenticatedSession();

    const service = TestBed.inject(UserProfileStateService);
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(ApplicationRef).tick();

    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(true);
    expect(service.publicDisplayName()).toBe('senhorleo');

    const loadPromise = service.ensureLoadedAsync();
    const req = http.expectOne('/api/v1/profile');
    req.flush(null, { status: 404, statusText: 'Not Found' });
    const result = await loadPromise;

    expect(result).toBeNull();
    expect(service.profile()).toBeNull();
    expect(service.displayName()).toBeNull();
    expect(service.publicDisplayName()).toBe('senhorleo');
    expect(service.isLoaded()).toBe(true);
    expect(localStorage.getItem(cacheKey(1))).toBeNull();
    http.verify();
  });

  // Cenário: Perfil retornado pela API é armazenado em Signals e criptografado no localStorage.
  // Objetivo: Garantir que o cache local criptografado oculte dados sensíveis e hidrate nova instância sem chamar a API.
  it('should encrypt profile in localStorage on load and hydrate fresh instance without HTTP calls', async () => {
    seedAuthenticatedSession(1, 'senhorleo');

    const service = TestBed.inject(UserProfileStateService);
    const http = TestBed.inject(HttpTestingController);

    const loadPromise = service.prefetchOnLoginAsync();
    const req = http.expectOne('/api/v1/profile');
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: MOCK_PROFILE,
    });
    const loaded = await loadPromise;

    expect(loaded).toEqual(MOCK_PROFILE);
    expect(service.profile()).toEqual(MOCK_PROFILE);
    expect(service.publicDisplayName()).toBe('Senhor Leo');

    const rawEncrypted = localStorage.getItem(cacheKey(1));
    expect(rawEncrypted).not.toBeNull();
    expect(rawEncrypted).toContain('"__kcmEncryptedEnvelope":true');
    expect(rawEncrypted).not.toContain('Senhor Leo');
    expect(rawEncrypted).not.toContain('Acordo reservado');

    service.setDisplayName('Leo Nick');
    expect(service.publicDisplayName()).toBe('Leo Nick');
    expect(service.profile()?.displayName).toBe('Leo Nick');
    http.verify();

    // Nova instância na mesma sessão descriptografa o cache local sem disparar GET /api/v1/profile.
    TestBed.resetTestingModule();
    configureModule();
    seedAuthenticatedSession(1, 'senhorleo');

    const freshService = TestBed.inject(UserProfileStateService);
    const freshHttp = TestBed.inject(HttpTestingController);
    const hydrated = await freshService.ensureLoadedAsync();

    expect(hydrated).toEqual(MOCK_PROFILE);
    expect(freshService.profile()).toEqual(MOCK_PROFILE);
    expect(freshService.isLoaded()).toBe(true);
    freshHttp.expectNone('/api/v1/profile');
    freshHttp.verify();
  });

  // Cenário: Cache criptografado pertence a outro usuário ou foi corrompido (chave rotacionada).
  // Objetivo: Descartar cache inválido e consultar GET /api/v1/profile como fallback seguro.
  it('should discard stale or undecryptable cache and fall back to API', async () => {
    seedAuthenticatedSession(1, 'user1');
    const firstService = TestBed.inject(UserProfileStateService);
    await firstService.updateCachedProfile(MOCK_PROFILE);
    expect(localStorage.getItem(cacheKey(1))).not.toBeNull();

    // Troca a chave de sessão para simular cache ilegível após nova sessão de navegador.
    persistedStoreKey = null;

    TestBed.resetTestingModule();
    configureModule();
    seedAuthenticatedSession(1, 'user1');

    const recoveredService = TestBed.inject(UserProfileStateService);
    const http = TestBed.inject(HttpTestingController);
    const loadPromise = recoveredService.ensureLoadedAsync();

    // Aguarda a tentativa assíncrona de descriptografia antes do fallback HTTP.
    const req = await waitForProfileRequest();
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: { ...MOCK_PROFILE, displayName: 'Recarregado' },
    });

    const profile = await loadPromise;
    expect(profile?.displayName).toBe('Recarregado');
    expect(recoveredService.profile()?.displayName).toBe('Recarregado');
    http.verify();
  });

  // Cenário: Erro na carga inicial seguido de retry ao abrir /profile, e limpeza no logout.
  // Objetivo: Permitir nova tentativa com retryOnError=true e remover ambos os caches em clearCache().
  it('should retry after error when retryOnError is true and clear both caches on clearCache', async () => {
    seedAuthenticatedSession(1, 'senhorleo');
    const service = TestBed.inject(UserProfileStateService);
    const http = TestBed.inject(HttpTestingController);

    const failedPromise = service.ensureLoadedAsync();
    const failReq = http.expectOne('/api/v1/profile');
    failReq.flush('error', { status: 500, statusText: 'Server Error' });
    await failedPromise;

    expect(service.hasError()).toBe(true);
    expect(await service.ensureLoadedAsync()).toBeNull();
    http.expectNone('/api/v1/profile');

    const retryPromise = service.ensureLoadedAsync({ retryOnError: true });
    const retryReq = http.expectOne('/api/v1/profile');
    retryReq.flush({ isSuccess: true, statusCode: 200, data: MOCK_PROFILE });
    await retryPromise;

    expect(service.hasError()).toBe(false);
    expect(service.profile()).toEqual(MOCK_PROFILE);
    expect(localStorage.getItem(cacheKey(1))).not.toBeNull();

    service.clearCache();
    expect(service.profile()).toBeNull();
    expect(service.displayName()).toBeNull();
    expect(service.loadState()).toBe('idle');
    expect(localStorage.getItem(cacheKey(1))).toBeNull();
    http.verify();
  });
  // Cenário: Perfil da API traz respostas padrão do checklist (dado sensível, LGPD).
  // Objetivo: Manter os defaults só em memória; o cache criptografado nunca os grava e o perfil lido do cache volta sem hidratar os defaults.
  it('should keep checklist defaults in memory only and never write them to the encrypted cache', async () => {
    const withDefaults: UserProfileDto = {
      ...MOCK_PROFILE,
      checklistDefaults: { question_x: { customText: 'Latex allergy' } },
    };
    seedAuthenticatedSession(1, 'senhorleo');
    const service = TestBed.inject(UserProfileStateService);
    const http = TestBed.inject(HttpTestingController);

    const loadPromise = service.ensureLoadedAsync();
    http
      .expectOne('/api/v1/profile')
      .flush({ isSuccess: true, statusCode: 200, data: withDefaults });
    await loadPromise;

    expect(service.profile()?.checklistDefaults).toEqual(withDefaults.checklistDefaults);
    expect(service.checklistDefaultsHydrated()).toBe(true);

    const stored = await TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).getEncrypted<{
      profile: UserProfileDto;
    }>(cacheKey(1), 'local');
    expect(stored?.profile.displayName).toBe('Senhor Leo');
    expect(stored?.profile.checklistDefaults).toBeUndefined();
    expect(JSON.stringify(stored)).not.toContain('Latex allergy');

    await service.updateCachedProfile(withDefaults);
    const storedAfterUpdate = await TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).getEncrypted<{
      profile: UserProfileDto;
    }>(cacheKey(1), 'local');
    expect(JSON.stringify(storedAfterUpdate)).not.toContain('Latex allergy');
    http.verify();

    TestBed.resetTestingModule();
    configureModule();
    seedAuthenticatedSession(1, 'senhorleo');
    const freshService = TestBed.inject(UserProfileStateService);
    const hydrated = await freshService.ensureLoadedAsync();

    expect(hydrated?.checklistDefaults).toBeUndefined();
    expect(freshService.checklistDefaultsHydrated()).toBe(false);
  });

  describe('cache scope by account', () => {
    const repository = () => TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
    const profileNamed = (displayName: string): UserProfileDto => ({
      ...MOCK_PROFILE,
      displayName,
    });
    const seedCache = (key: string, userId: number, displayName: string): Promise<boolean> =>
      repository().setEncrypted(
        key,
        { userId, profile: profileNamed(displayName), cachedAt: '2026-12-01T00:00:00.000Z' },
        undefined,
        'local',
      );
    const answerProfile = async (displayName: string): Promise<void> => {
      (await waitForProfileRequest()).flush({
        isSuccess: true,
        statusCode: 200,
        data: profileNamed(displayName),
      });
    };
    /** Sessão encerrada sem logout voluntário (expiração). */
    const expire = (): void => {
      TestBed.inject(AuthService).clearSession();
      TestBed.tick();
    };
    /** Entra na conta e espera o perfil dela ficar em memória e no navegador. */
    const signInWithCache = async (userId: number, displayName: string) => {
      seedAuthenticatedSession(userId, `user${userId}`);
      const service = TestBed.inject(UserProfileStateService);
      TestBed.tick();
      await service.updateCachedProfile(profileNamed(displayName));
      TestBed.inject(HttpTestingController)
        .match('/api/v1/profile')
        .forEach((request) => request.flush(null, { status: 500, statusText: 'Server Error' }));
      return service;
    };
    /** Segura a próxima cifra até `release`. */
    const holdNextEncryption = (): (() => void) => {
      const crypto = TestBed.inject(CryptoService);
      const encrypt = crypto.encrypt.bind(crypto);
      let release: () => void = () => undefined;
      const gate = new Promise<void>((resolve) => (release = resolve));
      jest.spyOn(crypto, 'encrypt').mockImplementationOnce(async (text: string) => {
        await gate;
        return encrypt(text);
      });
      return release;
    };

    // Cenário: a conta 42 assume a aba da 19, sem logout.
    // Objetivo: os dois caches coexistem e o perfil de 19 não aparece para a 42.
    it('should keep one cache per account on a direct switch', async () => {
      // Arrange
      const service = await signInWithCache(19, 'Nineteen');

      // Act
      seedAuthenticatedSession(42, 'user42');
      TestBed.tick();
      const shownDuringLoad = service.profile();
      await answerProfile('FortyTwo');
      await service.ensureLoadedAsync();
      await service.updateCachedProfile(profileNamed('FortyTwo'));

      // Assert
      expect(shownDuringLoad).toBeNull();
      expect(service.profile()?.displayName).toBe('FortyTwo');
      expect(localStorage.getItem(cacheKey(19))).not.toBeNull();
      expect(localStorage.getItem(cacheKey(42))).not.toBeNull();
      expect(
        localStorage.getItem(resolveScopedStorageKey(USER_PROFILE_ENCRYPTED_CACHE_KEY, null)),
      ).toBeNull();
    });

    // Cenário: a resposta do perfil da 19 chega depois de a 42 assumir a sessão.
    // Objetivo: ela não chega ao Signal nem ao cache.
    it('should ignore a late profile of the previous account', async () => {
      // Arrange
      seedAuthenticatedSession(19, 'user19');
      const service = TestBed.inject(UserProfileStateService);
      const http = TestBed.inject(HttpTestingController);
      const first = service.ensureLoadedAsync();
      const lateRequest = http.expectOne('/api/v1/profile');
      seedAuthenticatedSession(42, 'user42');
      TestBed.tick();

      // Act
      lateRequest.flush({ isSuccess: true, statusCode: 200, data: profileNamed('Nineteen') });
      const late = await first;

      // Assert
      expect(late).toBeNull();
      expect(service.profile()).toBeNull();
      expect(service.isLoading()).toBe(true);
      expect(localStorage.getItem(cacheKey(19))).toBeNull();
      expect(localStorage.getItem(cacheKey(42))).toBeNull();
      await answerProfile('FortyTwo');
    });

    // Cenário: boot com cache da conta, antes de o refresh restaurar a sessão.
    // Objetivo: nada é apagado.
    it('should keep the cache while the session is not restored yet', async () => {
      // Arrange
      await seedCache(cacheKey(19), 19, 'Nineteen');

      // Act
      TestBed.inject(UserProfileStateService);
      TestBed.tick();

      // Assert
      expect(localStorage.getItem(cacheKey(19))).not.toBeNull();
    });

    // Cenário: sessão expirada ou logout com o perfil da 19 carregado e cache da 42 no navegador.
    // Objetivo: sai só o cache da 19.
    it.each([
      ['expiry', (): void => expire()],
      [
        'logout',
        (): void => {
          const service = TestBed.inject(UserProfileStateService);
          TestBed.inject(AuthService)
            .logout()
            .subscribe(() => service.clearCache());
          TestBed.inject(HttpTestingController)
            .expectOne('/api/v1/auth/logout')
            .flush({ isSuccess: true, statusCode: 200, data: true });
          TestBed.tick();
        },
      ],
    ])('should remove only the own cache on %s', async (_label, leave) => {
      // Arrange
      await seedCache(cacheKey(42), 42, 'FortyTwo');
      const service = await signInWithCache(19, 'Nineteen');

      // Act
      leave();

      // Assert
      expect(service.profile()).toBeNull();
      expect(localStorage.getItem(cacheKey(19))).toBeNull();
      expect(localStorage.getItem(cacheKey(42))).not.toBeNull();
    });

    // Cenário: o cache ainda está sendo cifrado quando a sessão termina.
    // Objetivo: a gravação atrasada não recria a chave.
    it.each([
      ['expiry', (): void => expire()],
      ['clearCache', (): void => TestBed.inject(UserProfileStateService).clearCache()],
      [
        'account deletion',
        (): void => {
          TestBed.inject(UserProfileStateService).clearCache();
          TestBed.inject(AuthService).clearSession();
          TestBed.inject(ScopedStorageMaintenanceService).purgeUserScope(19);
          TestBed.tick();
        },
      ],
    ])('should not recreate the cache of a write in flight during %s', async (_label, leave) => {
      // Arrange
      const service = await signInWithCache(19, 'Nineteen');
      const release = holdNextEncryption();
      const writing = service.updateCachedProfile(profileNamed('Late'));

      // Act
      leave();
      release();
      await writing;

      // Assert
      expect(localStorage.getItem(cacheKey(19))).toBeNull();
    });

    // Cenário: cache anterior ao escopo, sem sufixo.
    // Objetivo: é descartado, sem virar cache de conta alguma.
    it('should discard the cache from before the scope', async () => {
      // Arrange
      await seedCache(USER_PROFILE_ENCRYPTED_CACHE_KEY, 19, 'Legacy');
      seedAuthenticatedSession(19, 'user19');

      // Act
      const service = TestBed.inject(UserProfileStateService);
      const loading = service.ensureLoadedAsync();
      await answerProfile('FromApi');
      await loading;

      // Assert
      expect(localStorage.getItem(USER_PROFILE_ENCRYPTED_CACHE_KEY)).toBeNull();
      expect(service.profile()?.displayName).toBe('FromApi');
    });

    // Cenário: a chave da conta guarda um conteúdo que declara outro dono.
    // Objetivo: ele é ignorado e o perfil vem da API.
    it('should ignore a cached payload of another account', async () => {
      // Arrange
      await seedCache(cacheKey(19), 42, 'FortyTwo');
      seedAuthenticatedSession(19, 'user19');
      const service = TestBed.inject(UserProfileStateService);

      // Act
      const loading = service.ensureLoadedAsync();
      const request = await waitForProfileRequest();
      const shownBeforeApi = service.profile();
      request.flush({
        isSuccess: true,
        statusCode: 200,
        data: profileNamed('Nineteen'),
      });
      await loading;

      // Assert
      expect(shownBeforeApi).toBeNull();
      expect(service.profile()?.displayName).toBe('Nineteen');
    });
  });
});
