import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { UserProfileDto } from '../models';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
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
      deleteKey: jest.fn(async () => {
        persistedStoreKey = null;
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
    expect(localStorage.getItem(USER_PROFILE_ENCRYPTED_CACHE_KEY)).toBeNull();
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

    const rawEncrypted = localStorage.getItem(USER_PROFILE_ENCRYPTED_CACHE_KEY);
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
    expect(localStorage.getItem(USER_PROFILE_ENCRYPTED_CACHE_KEY)).not.toBeNull();

    // Troca a chave de sessão para simular cache ilegível após nova sessão de navegador.
    await TestBed.inject(CryptoService).resetSessionKey();

    TestBed.resetTestingModule();
    configureModule();
    seedAuthenticatedSession(1, 'user1');

    const recoveredService = TestBed.inject(UserProfileStateService);
    const http = TestBed.inject(HttpTestingController);
    const loadPromise = recoveredService.ensureLoadedAsync();

    // Aguarda a tentativa assíncrona de descriptografia antes do fallback HTTP.
    await new Promise((resolve) => setTimeout(resolve, 20));
    const req = http.expectOne('/api/v1/profile');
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
    expect(localStorage.getItem(USER_PROFILE_ENCRYPTED_CACHE_KEY)).not.toBeNull();

    service.clearCache();
    expect(service.profile()).toBeNull();
    expect(service.displayName()).toBeNull();
    expect(service.loadState()).toBe('idle');
    expect(localStorage.getItem(USER_PROFILE_ENCRYPTED_CACHE_KEY)).toBeNull();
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
    }>(USER_PROFILE_ENCRYPTED_CACHE_KEY, 'local');
    expect(stored?.profile.displayName).toBe('Senhor Leo');
    expect(stored?.profile.checklistDefaults).toBeUndefined();
    expect(JSON.stringify(stored)).not.toContain('Latex allergy');

    await service.updateCachedProfile(withDefaults);
    const storedAfterUpdate = await TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).getEncrypted<{
      profile: UserProfileDto;
    }>(USER_PROFILE_ENCRYPTED_CACHE_KEY, 'local');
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
});
