import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import {
  AUTH_MESSAGE_KEYS,
  AuthApiError,
  AuthUser,
  LoginResponse,
  RegisterOutcome,
} from '../models';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../repositories';
import { APP_ROUTE_URLS } from '../routes';
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import {
  PREF_THEME_KEY,
  STORAGE_SCOPE_HINT_KEY,
  USER_PROFILE_ENCRYPTED_CACHE_KEY,
} from '../storage/storage-keys.constants';
import { StorageScopeService } from '../storage/storage-scope.service';
import {
  AUTH_SESSION_STORAGE_KEY,
  AuthService,
  SESSION_LOCK_WAIT_MS,
  SESSION_HINT_STORAGE_KEY,
  SESSION_REFRESH_LOCK_NAME,
  SESSION_RESTORE_TIMEOUT_MS,
} from './auth.service';
import { API_BASE_URL } from './base-data.service';
import { I18nService } from './i18n.service';
import { NetworkStatusService } from './network-status.service';
import { TERMS_ACCEPTANCE_CONFIG } from './terms-acceptance.config';

const MOCK_USER: AuthUser = {
  id: 1,
  login: 'user.kink',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
};

const FUTURE_EXPIRY = new Date(Date.now() + 60 * 60 * 1000).toISOString();

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  function setupTestBed(): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
      ],
    });

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authErrorLoginFailed: 'Não foi possível entrar.',
        authErrorRegisterFailed: 'Não foi possível cadastrar.',
        authErrorForgotFailed: 'Não foi possível solicitar a recuperação.',
        authErrorResetFailed: 'Não foi possível redefinir a senha.',
        authErrorActivateFailed: 'Não foi possível ativar a conta.',
        authErrorResendFailed: 'Não foi possível reenviar o link.',
        authAccountPendingActivation: 'Conta pendente de ativação.',
        authActivateExpired: 'Link expirado.',
        authActivateInvalid: 'Link inválido.',
        authErrorTemporaryPasswordExpired: 'Senha temporária expirada.',
        authErrorTemporaryPasswordInvalid: 'Senha temporária inválida.',
        authErrorUnexpected: 'Ocorreu um erro. Tente mais tarde ou contate o suporte.',
      },
    });
    translate.use('pt-BR');

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  }

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    httpMock?.verify();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: Autenticação bem-sucedida de usuário via login/e-mail e senha.
  // Objetivo: Garantir chamada POST /api/v1/auth/login com withCredentials, estado apenas em memória e zero vazamento para localStorage/sessionStorage.
  it('should authenticate user in memory with withCredentials and never persist session in localStorage or sessionStorage', () => {
    // Arrange
    setupTestBed();
    const loginData: LoginResponse = {
      accessToken: 'jwt-access-token',
      refreshToken: '',
      expiresAtUtc: FUTURE_EXPIRY,
      refreshTokenExpiresAtUtc: FUTURE_EXPIRY,
      user: MOCK_USER,
    };

    let receivedUser: AuthUser | undefined;

    // Act
    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe((user) => {
      receivedUser = user;
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.get('Accept-Language')).toBe('pt-BR');
    req.flush({ isSuccess: true, statusCode: 200, data: loginData });

    // Assert
    expect(receivedUser).toEqual(MOCK_USER);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.accessToken()).toBe('jwt-access-token');
    expect(service.user()).toEqual(MOCK_USER);
    expect(service.isLoading()).toBe(false);
    expect(service.errorMessage()).toBeNull();
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Inicialização silenciosa via cookie HttpOnly (initializeSession) e limpeza de resíduo legado.
  // Objetivo: Purgar eventual chave legada do localStorage e restaurar sessão via POST /auth/refresh com withCredentials.
  it('should purge legacy localStorage session on startup and restore session silently via initializeSession()', async () => {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify({ accessToken: 'legacy-token' }));

    setupTestBed();
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
    expect(service.isAuthenticated()).toBe(false);

    const initPromise = service.initializeSession();
    const refreshReq = httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');
    expect(refreshReq.request.method).toBe('POST');
    expect(refreshReq.request.withCredentials).toBe(true);
    expect(refreshReq.request.body).toEqual({});
    refreshReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'bootstrapped-access-token',
        expiresAtUtc: FUTURE_EXPIRY,
        user: MOCK_USER,
      },
    });

    await initPromise;
    expect(service.isAuthenticated()).toBe(true);
    expect(service.accessToken()).toBe('bootstrapped-access-token');
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Visitante anônimo (sem dica de sessão) abre o app.
  // Objetivo: Não chamar /auth/refresh no boot e liberar sessionReady imediatamente.
  it('should not call refresh and should be ready when there is no session hint', async () => {
    localStorage.removeItem(SESSION_HINT_STORAGE_KEY);
    setupTestBed();

    await service.initializeSession();

    httpMock.expectNone('https://api.example.test/api/v1/auth/refresh');
    expect(service.sessionReady()).toBe(true);
    expect(service.isAuthenticated()).toBe(false);
  });

  // Cenário: Falha silenciosa de initializeSession() quando não há cookie HttpOnly válido.
  // Objetivo: Permanecer não autenticado sem exibir mensagem de erro na UI.
  it('should fail silently in initializeSession() when refresh returns 401', async () => {
    setupTestBed();
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    const initPromise = service.initializeSession();

    const refreshReq = httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');
    refreshReq.flush({}, { status: 401, statusText: 'Unauthorized' });

    await initPromise;
    expect(service.isAuthenticated()).toBe(false);
    expect(service.errorMessage()).toBeNull();
    expect(service.sessionReady()).toBe(true);
  });

  // Cenário: initializeSession() com refresh bem-sucedido.
  // Objetivo: Marcar sessionReady somente quando a restauração terminar.
  it('should set sessionReady after a successful initializeSession()', async () => {
    setupTestBed();
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    expect(service.sessionReady()).toBe(false);

    const initPromise = service.initializeSession();
    expect(service.sessionReady()).toBe(false);
    httpMock.expectOne('https://api.example.test/api/v1/auth/refresh').flush({
      isSuccess: true,
      statusCode: 200,
      data: { accessToken: 'token', expiresAtUtc: FUTURE_EXPIRY, user: MOCK_USER },
    });
    await initPromise;

    expect(service.sessionReady()).toBe(true);
    expect(service.isAuthenticated()).toBe(true);
  });

  // Cenário: O refresh demora além do limite (API lenta/travada em celular).
  // Objetivo: initializeSession() resolve sem sessão após o timeout e libera sessionReady, sem bloquear o app.
  it('should resolve initializeSession() and set sessionReady when the refresh times out', async () => {
    jest.useFakeTimers();
    try {
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
      setupTestBed();

      const initPromise = service.initializeSession();
      httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');
      await jest.advanceTimersByTimeAsync(SESSION_RESTORE_TIMEOUT_MS + 1);
      await initPromise;

      expect(service.sessionReady()).toBe(true);
      expect(service.isAuthenticated()).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  // Cenário: waitForSessionReady() chamado antes e depois da restauração.
  // Objetivo: Resolver true quando a sessão fica pronta e false quando o tempo de espera esgota.
  it('should resolve waitForSessionReady() true when ready and false on timeout', async () => {
    jest.useFakeTimers();
    try {
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
      setupTestBed();
      const waiting = service.waitForSessionReady(50);
      httpMock
        .expectOne('https://api.example.test/api/v1/auth/refresh')
        .flush({}, { status: 401, statusText: 'Unauthorized' });
      await expect(waiting).resolves.toBe(true);
      await expect(service.waitForSessionReady(50)).resolves.toBe(true);

      TestBed.resetTestingModule();
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
      setupTestBed();
      const slow = service.waitForSessionReady(50);
      httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');
      await jest.advanceTimersByTimeAsync(51);
      await expect(slow).resolves.toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  // Cenário: O refresh pendura além do limite.
  // Objetivo: O timeout cancela a requisição HTTP e libera o refreshInFlight$ para uma nova tentativa.
  it('should cancel the pending refresh request on timeout and allow a new refresh', async () => {
    jest.useFakeTimers();
    try {
      setupTestBed();
      let failed = false;
      service.refreshAccessToken().subscribe({
        error: () => {
          failed = true;
        },
      });
      const first = httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');

      await jest.advanceTimersByTimeAsync(SESSION_RESTORE_TIMEOUT_MS + 1);

      expect(failed).toBe(true);
      expect(first.cancelled).toBe(true);
      service.refreshAccessToken().subscribe({ error: () => undefined });
      httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');
    } finally {
      jest.useRealTimers();
    }
  });

  // Cenário: Login conclui enquanto um refresh antigo ainda está em andamento e depois falha com 401 atrasado.
  // Objetivo: O 401 atrasado não pode apagar a sessão nem a dica do login novo.
  it('should keep the new session when a stale refresh fails with 401 after login', () => {
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    setupTestBed();
    service.refreshAccessToken().subscribe({ error: () => undefined });
    const refreshReq = httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');

    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: { accessToken: 'new-token', expiresAtUtc: FUTURE_EXPIRY, user: MOCK_USER },
    });
    refreshReq.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(service.isAuthenticated()).toBe(true);
    expect(service.accessToken()).toBe('new-token');
    expect(localStorage.getItem(SESSION_HINT_STORAGE_KEY)).not.toBeNull();
  });

  // Cenário: Logout acontece enquanto um refresh antigo está em andamento e ele responde 200 depois.
  // Objetivo: O 200 atrasado não pode autenticar novamente após o logout.
  it('should not authenticate from a stale refresh success after logout', () => {
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    setupTestBed();
    service.refreshAccessToken().subscribe({ error: () => undefined });
    const refreshReq = httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');

    service.logout().subscribe();
    refreshReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: { accessToken: 'late', expiresAtUtc: FUTURE_EXPIRY, user: MOCK_USER },
    });

    expect(service.isAuthenticated()).toBe(false);
  });

  // Cenário: Refresh rejeitado com 429 (limite) e com 403.
  // Objetivo: 429 mantém a dica; 400, 401 e 403 a apagam.
  it('should keep the hint on 429 and clear it on 403', async () => {
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    setupTestBed();
    const first = service.initializeSession();
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/refresh')
      .flush({}, { status: 429, statusText: 'Too Many Requests' });
    await first;
    expect(localStorage.getItem(SESSION_HINT_STORAGE_KEY)).not.toBeNull();

    const second = service.initializeSession();
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/refresh')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    await second;
    expect(localStorage.getItem(SESSION_HINT_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Refresh rejeitado (401) e refresh com falha de rede.
  // Objetivo: 401 remove a dica de sessão; falha de rede/timeout a preserva para a próxima abertura.
  it('should clear the session hint on 401 and keep it on network failure', async () => {
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    setupTestBed();
    const first = service.initializeSession();
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/refresh')
      .error(new ProgressEvent('error'), { status: 0 });
    await first;
    expect(localStorage.getItem(SESSION_HINT_STORAGE_KEY)).not.toBeNull();

    const second = service.initializeSession();
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/refresh')
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    await second;
    expect(localStorage.getItem(SESSION_HINT_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Falha de rede (ex.: API indisponível / Failed to fetch).
  // Objetivo: Nunca expor mensagem técnica ao usuário; usar texto amigável de suporte.
  it('should show friendly unexpected message on network login failure', () => {
    setupTestBed();
    let capturedError: Error | undefined;

    service.login({ loginOrEmail: 'admin', password: 'Strong@123' }).subscribe({
      error: (err: Error) => {
        capturedError = err;
      },
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/login');
    req.flush('Failed to fetch', { status: 0, statusText: 'Unknown Error' });

    expect(capturedError?.message).toBe('Ocorreu um erro. Tente mais tarde ou contate o suporte.');
    expect(service.errorMessage()).toBe('Ocorreu um erro. Tente mais tarde ou contate o suporte.');
    expect(service.isAuthenticated()).toBe(false);
  });

  // Cenário: Falha de autenticação com mensagem detalhada retornada pelo backend.
  // Objetivo: Expor a mensagem da API no signal errorMessage e manter usuário não autenticado.
  it('should capture API validation error message when login fails', () => {
    // Arrange
    setupTestBed();
    let capturedError: Error | undefined;

    // Act
    service.login({ loginOrEmail: 'wrong', password: 'bad' }).subscribe({
      error: (err: Error) => {
        capturedError = err;
      },
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/login');
    req.flush({ message: 'Credenciais inválidas.' }, { status: 401, statusText: 'Unauthorized' });

    // Assert
    expect(capturedError?.message).toBe('Credenciais inválidas.');
    expect(service.isAuthenticated()).toBe(false);
    expect(service.errorMessage()).toBe('Credenciais inválidas.');
    expect(service.isLoading()).toBe(false);

    service.clearError();
    expect(service.errorMessage()).toBeNull();
  });

  // Cenário: Cadastro de novo usuário com sucesso e com erro de conflito.
  // Objetivo: Garantir envio para /api/v1/auth/register e tratamento de erro da API.
  it('should register a user and handle registration error messages', () => {
    // Arrange
    setupTestBed();
    let createdOutcome: RegisterOutcome | undefined;
    let registerErr: Error | undefined;

    // Act — Sucesso
    service
      .register({
        login: 'user.kink',
        email: 'user.kink@example.com',
        password: 'Strong@123',
        confirmPassword: 'Strong@123',
        acceptTerms: true,
      })
      .subscribe((outcome) => {
        createdOutcome = outcome;
      });

    const okReq = httpMock.expectOne('https://api.example.test/api/v1/auth/register');
    expect(okReq.request.method).toBe('POST');
    okReq.flush({ isSuccess: true, statusCode: 201, data: MOCK_USER });
    expect(createdOutcome).toEqual({ kind: 'created', user: MOCK_USER });

    // Act — Erro de validação do backend
    service
      .register({
        login: 'user.kink',
        email: 'user.kink@example.com',
        password: 'Strong@123',
        confirmPassword: 'Strong@123',
        acceptTerms: true,
      })
      .subscribe({
        error: (err: Error) => {
          registerErr = err;
        },
      });

    const errReq = httpMock.expectOne('https://api.example.test/api/v1/auth/register');
    errReq.flush(
      { errors: [{ field: 'Login', message: 'Login já cadastrado.' }] },
      { status: 409, statusText: 'Conflict' },
    );

    // Assert
    expect(registerErr?.message).toBe('Login já cadastrado.');
    expect(service.errorMessage()).toBe('Login já cadastrado.');
  });

  // Cenário: Sessão autenticada em memória e logout com Bearer token + cookie HttpOnly.
  // Objetivo: Garantir envio de logout com withCredentials e limpeza completa da sessão em memória.
  it('should clear in-memory session on logout with withCredentials', () => {
    // Arrange
    setupTestBed();
    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'saved-jwt-token',
        expiresAtUtc: FUTURE_EXPIRY,
        user: MOCK_USER,
      },
    });
    expect(service.isAuthenticated()).toBe(true);
    expect(service.user()?.login).toBe('user.kink');

    // Act
    let completed = false;
    service.logout().subscribe(() => {
      completed = true;
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/logout');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({});
    expect(req.request.headers.get('Authorization')).toBe('Bearer saved-jwt-token');
    req.flush({ isSuccess: true, statusCode: 200, data: true });

    // Assert
    expect(completed).toBe(true);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.user()).toBeNull();
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Logout enquanto o usuário está em `/profile`.
  // Objetivo: Limpar a sessão e redirecionar para a home raiz (`/`).
  it('should navigate to landing when logging out from an auth-required route', () => {
    setupTestBed();
    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'saved-jwt-token',
        expiresAtUtc: FUTURE_EXPIRY,
        user: MOCK_USER,
      },
    });
    const router = TestBed.inject(Router);
    jest.spyOn(router, 'url', 'get').mockReturnValue(APP_ROUTE_URLS.profile);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    service.logout().subscribe();

    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/logout');
    req.flush({ isSuccess: true, statusCode: 200, data: true });

    expect(service.isAuthenticated()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith(['/'], { replaceUrl: true });
  });

  // Cenário: Renovação de access token com deduplicação de chamadas concorrentes e limpeza em falha.
  // Objetivo: Garantir que chamadas paralelas a refreshAccessToken() disparem apenas 1 POST /api/v1/auth/refresh com withCredentials.
  it('should deduplicate concurrent refreshAccessToken() calls and clear session on failure', () => {
    setupTestBed();
    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'old-access-token',
        expiresAtUtc: FUTURE_EXPIRY,
        user: MOCK_USER,
      },
    });

    let tokenA: string | undefined;
    let tokenB: string | undefined;

    service.refreshAccessToken().subscribe((t) => (tokenA = t));
    service.refreshAccessToken().subscribe((t) => (tokenB = t));

    const refreshReq = httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');
    expect(refreshReq.request.method).toBe('POST');
    expect(refreshReq.request.withCredentials).toBe(true);
    expect(refreshReq.request.body).toEqual({});
    refreshReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'new-access-token',
        expiresAtUtc: FUTURE_EXPIRY,
        user: MOCK_USER,
      },
    });

    expect(tokenA).toBe('new-access-token');
    expect(tokenB).toBe('new-access-token');
    expect(service.accessToken()).toBe('new-access-token');
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();

    let refreshFailed = false;
    service.refreshAccessToken().subscribe({
      error: () => {
        refreshFailed = true;
      },
    });

    const failReq = httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');
    failReq.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(refreshFailed).toBe(true);
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Refresh rejeitado (401) estando em /profile (rota que exige login).
  // Objetivo: Levar a /signin com returnUrl sanitizado e reason=expired, sem ir à landing.
  it('should redirect to signin with returnUrl and reason=expired when the refresh is rejected on an auth-required route', () => {
    setupTestBed();
    const router = TestBed.inject(Router);
    jest.spyOn(router, 'url', 'get').mockReturnValue(`${APP_ROUTE_URLS.profile}?tab=1`);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    service.refreshAccessToken().subscribe({ error: () => undefined });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/refresh')
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(navigateSpy).toHaveBeenCalledWith(['/signin'], {
      queryParams: { returnUrl: '/profile?tab=1', reason: 'expired' },
      replaceUrl: true,
    });
  });

  // Cenário: Refresh rejeitado (401) em rota pública.
  // Objetivo: Marcar sessionExpired no NetworkStatusService e não navegar.
  it('should flag sessionExpired without redirecting when the refresh is rejected on a public route during use', () => {
    setupTestBed();
    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: { accessToken: 'access-token', expiresAtUtc: FUTURE_EXPIRY, user: MOCK_USER },
    });
    const router = TestBed.inject(Router);
    jest.spyOn(router, 'url', 'get').mockReturnValue('/about');
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    service.refreshAccessToken().subscribe({ error: () => undefined });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/refresh')
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(TestBed.inject(NetworkStatusService).sessionExpired()).toBe(true);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: Bootstrap com dica de sessão e refresh rejeitado (401) em rota pública, sem sessão prévia.
  // Objetivo: Limpar a dica em silêncio, sem sinalizar sessionExpired nem navegar.
  it('should clear the session hint silently without sessionExpired when the bootstrap refresh is rejected', () => {
    setupTestBed();
    const router = TestBed.inject(Router);
    jest.spyOn(router, 'url', 'get').mockReturnValue('/about');
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    service.refreshAccessToken().subscribe({ error: () => undefined });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/refresh')
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(TestBed.inject(NetworkStatusService).sessionExpired()).toBe(false);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: Falha de rede (status 0) no refresh em /profile.
  // Objetivo: Não tratar como sessão expirada (nem redirecionar nem sinalizar).
  it('should not treat a network failure on refresh as session expiry', () => {
    setupTestBed();
    const router = TestBed.inject(Router);
    jest.spyOn(router, 'url', 'get').mockReturnValue(APP_ROUTE_URLS.profile);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    service.refreshAccessToken().subscribe({ error: () => undefined });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/refresh')
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown' });

    expect(TestBed.inject(NetworkStatusService).sessionExpired()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/'], { replaceUrl: true });
  });

  // Cenário: Cadastro retorna 201 com Auth.UserRegisteredPendingActivation (sem JWT).
  // Objetivo: Garantir resultado pendingActivation com e-mail digitado e nenhuma sessão persistida.
  it('should return pendingActivation outcome on 201 without persisting a session', () => {
    // Arrange
    setupTestBed();
    let outcome: RegisterOutcome | undefined;

    // Act
    service
      .register({
        login: 'user.kink',
        email: 'user.kink@example.com',
        password: 'Strong@123',
        confirmPassword: 'Strong@123',
        acceptTerms: true,
      })
      .subscribe((value) => {
        outcome = value;
      });
    httpMock.expectOne('https://api.example.test/api/v1/auth/register').flush({
      isSuccess: true,
      statusCode: 201,
      messageKey: AUTH_MESSAGE_KEYS.userRegisteredPendingActivation,
      data: { ...MOCK_USER, isActive: false },
    });

    // Assert
    expect(outcome).toEqual({
      kind: 'pendingActivation',
      email: 'user.kink@example.com',
      messageKey: AUTH_MESSAGE_KEYS.userRegisteredPendingActivation,
    });
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Cadastro conflita com conta inativa (409 Auth.AccountPendingActivation).
  // Objetivo: Converter o 409 em resultado pendingActivation (não em erro) para exibir o reenvio.
  it('should map 409 AccountPendingActivation on register to pendingActivation outcome', () => {
    // Arrange
    setupTestBed();
    let outcome: RegisterOutcome | undefined;
    let failed = false;

    // Act
    service
      .register({
        login: 'user.kink',
        email: 'user.kink@example.com',
        password: 'Strong@123',
        confirmPassword: 'Strong@123',
        acceptTerms: true,
      })
      .subscribe({
        next: (value) => (outcome = value),
        error: () => (failed = true),
      });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/register')
      .flush(
        { isSuccess: false, messageKey: AUTH_MESSAGE_KEYS.accountPendingActivation },
        { status: 409, statusText: 'Conflict' },
      );

    // Assert
    expect(failed).toBe(false);
    expect(outcome).toEqual({
      kind: 'pendingActivation',
      email: 'user.kink@example.com',
      messageKey: AUTH_MESSAGE_KEYS.accountPendingActivation,
    });
    expect(service.errorMessage()).toBeNull();
  });

  // Cenário: Login com senha correta em conta inativa (403 Auth.AccountPendingActivation).
  // Objetivo: Expor AuthApiError com messageKey, mensagem traduzida e nenhuma sessão persistida.
  it('should surface AccountPendingActivation on 403 login without persisting a session', () => {
    // Arrange
    setupTestBed();
    let capturedError: unknown;

    // Act
    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe({
      error: (err: unknown) => {
        capturedError = err;
      },
    });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/login')
      .flush(
        { isSuccess: false, messageKey: AUTH_MESSAGE_KEYS.accountPendingActivation },
        { status: 403, statusText: 'Forbidden' },
      );

    // Assert
    expect(capturedError).toBeInstanceOf(AuthApiError);
    expect((capturedError as AuthApiError).messageKey).toBe(
      AUTH_MESSAGE_KEYS.accountPendingActivation,
    );
    expect((capturedError as AuthApiError).message).toBe('Conta pendente de ativação.');
    expect(service.errorMessage()).toBe('Conta pendente de ativação.');
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Fluxos públicos de recuperação de senha e ativação (forgot, reset, activate, resend).
  // Objetivo: Garantir POST nos endpoints corretos, payload intacto e nenhuma sessão persistida.
  it('should call public forgot, reset, activate and resend endpoints without persisting a session', () => {
    // Arrange
    setupTestBed();
    const completed: string[] = [];

    // Act
    service.forgotPassword({ email: 'user@example.com' }).subscribe(() => completed.push('forgot'));
    const forgotReq = httpMock.expectOne('https://api.example.test/api/v1/auth/password/forgot');
    expect(forgotReq.request.method).toBe('POST');
    expect(forgotReq.request.body).toEqual({ email: 'user@example.com' });
    expect(forgotReq.request.headers.get('Accept-Language')).toBe('pt-BR');
    forgotReq.flush({ isSuccess: true, statusCode: 200 });

    const resetPayload = {
      email: 'user@example.com',
      temporaryPassword: 'Temp@1234',
      newPassword: 'Strong@123',
      confirmPassword: 'Strong@123',
    };
    service.resetPasswordWithTemporary(resetPayload).subscribe(() => completed.push('reset'));
    const resetReq = httpMock.expectOne('https://api.example.test/api/v1/auth/password/reset');
    expect(resetReq.request.body).toEqual(resetPayload);
    resetReq.flush({ isSuccess: true, statusCode: 200 });

    service.activateAccount({ token: 'abc' }).subscribe(() => completed.push('activate'));
    const activateReq = httpMock.expectOne('https://api.example.test/api/v1/auth/activate');
    expect(activateReq.request.body).toEqual({ token: 'abc' });
    activateReq.flush({ isSuccess: true, statusCode: 200 });

    service
      .resendActivation({ email: 'user@example.com' })
      .subscribe(() => completed.push('resend'));
    const resendReq = httpMock.expectOne('https://api.example.test/api/v1/auth/activate/resend');
    expect(resendReq.request.body).toEqual({ email: 'user@example.com' });
    resendReq.flush({ isSuccess: true, statusCode: 200 });

    // Assert
    expect(completed).toEqual(['forgot', 'reset', 'activate', 'resend']);
    expect(service.isLoading()).toBe(false);
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  // Cenário: Erros de ativação e de senha temporária retornados com messageKey.
  // Objetivo: Mapear messageKey para mensagens i18n e preservar a chave no AuthApiError.
  it('should map activation and temporary password messageKeys to localized errors', () => {
    // Arrange
    setupTestBed();
    const errors: AuthApiError[] = [];
    const collect = (err: unknown) => errors.push(err as AuthApiError);

    // Act
    service.activateAccount({ token: 'old' }).subscribe({ error: collect });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/activate')
      .flush(
        { messageKey: AUTH_MESSAGE_KEYS.activationTokenExpired },
        { status: 410, statusText: 'Gone' },
      );

    service.activateAccount({ token: 'bad' }).subscribe({ error: collect });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/activate')
      .flush(
        { messageKey: AUTH_MESSAGE_KEYS.activationTokenInvalid },
        { status: 400, statusText: 'Bad Request' },
      );

    service
      .resetPasswordWithTemporary({
        email: 'user@example.com',
        temporaryPassword: 'Temp@1234',
        newPassword: 'Strong@123',
        confirmPassword: 'Strong@123',
      })
      .subscribe({ error: collect });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/password/reset')
      .flush(
        { messageKey: AUTH_MESSAGE_KEYS.temporaryPasswordExpired },
        { status: 400, statusText: 'Bad Request' },
      );

    service.forgotPassword({ email: 'user@example.com' }).subscribe({ error: collect });
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/password/forgot')
      .flush({ message: 'E-mail inválido.' }, { status: 400, statusText: 'Bad Request' });

    // Assert
    expect(errors.map((e) => e.message)).toEqual([
      'Link expirado.',
      'Link inválido.',
      'Senha temporária expirada.',
      'E-mail inválido.',
    ]);
    expect(errors[0].messageKey).toBe(AUTH_MESSAGE_KEYS.activationTokenExpired);
    expect(errors[0].status).toBe(410);
    expect(service.isLoading()).toBe(false);
  });

  // Cenário: Sinais reativos de aceitação dos Termos de Uso no AuthService.
  // Objetivo: Garantir que hasAcceptedTerms e needsTermsAcceptance refletem a sessão atual.
  it('should compute hasAcceptedTerms and needsTermsAcceptance based on current user', () => {
    setupTestBed();
    expect(service.hasAcceptedTerms()).toBe(false);
    expect(service.needsTermsAcceptance()).toBe(false);

    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'jwt',
        refreshToken: 'ref',
        expiresAtUtc: FUTURE_EXPIRY,
        refreshTokenExpiresAtUtc: FUTURE_EXPIRY,
        user: { ...MOCK_USER, hasAcceptedCurrentTerms: false },
      },
    });

    expect(service.hasAcceptedTerms()).toBe(false);
    expect(service.needsTermsAcceptance()).toBe(true);

    service.updateCurrentUser({ ...MOCK_USER, hasAcceptedCurrentTerms: true });
    expect(service.hasAcceptedTerms()).toBe(true);
    expect(service.needsTermsAcceptance()).toBe(false);
  });

  // Cenário: Usuário que aceitou a 1.0.0 entra depois da publicação da 1.1.0 (o servidor devolve hasAcceptedCurrentTerms=false).
  // Objetivo: Exigir novo aceite uma única vez; ao aceitar a 1.1.0 o acesso é liberado sem voltar à tela de aceite.
  it('should require terms acceptance for a user who accepted 1.0.0 and release access after accepting 1.1.0', () => {
    setupTestBed();

    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'jwt',
        refreshToken: 'ref',
        expiresAtUtc: FUTURE_EXPIRY,
        refreshTokenExpiresAtUtc: FUTURE_EXPIRY,
        user: { ...MOCK_USER, hasAcceptedCurrentTerms: false, acceptedTermsVersion: '1.0.0' },
      },
    });

    expect(service.needsTermsAcceptance()).toBe(true);

    service.updateCurrentUser({
      ...MOCK_USER,
      hasAcceptedCurrentTerms: true,
      acceptedTermsVersion: '1.1.0',
    });

    expect(service.needsTermsAcceptance()).toBe(false);
    expect(service.user()?.acceptedTermsVersion).toBe('1.1.0');
  });

  it('should keep needsTermsAcceptance false when TERMS_ACCEPTANCE_CONFIG.enabled is false', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        {
          provide: TERMS_ACCEPTANCE_CONFIG,
          useValue: { enabled: false, currentVersion: '1.0.0' },
        },
      ],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);

    service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'jwt',
        refreshToken: 'ref',
        expiresAtUtc: FUTURE_EXPIRY,
        refreshTokenExpiresAtUtc: FUTURE_EXPIRY,
        user: { ...MOCK_USER, hasAcceptedCurrentTerms: false },
      },
    });

    expect(service.termsAcceptanceEnabled).toBe(false);
    expect(service.needsTermsAcceptance()).toBe(false);
  });

  // Cenário: usuário autenticado com e sem papéis informados pela API.
  // Objetivo: `roles` fica vazio quando ausente e `hasAnyRole` reflete os papéis da conta.
  it('should expose roles and hasAnyRole for the authenticated user', () => {
    setupTestBed();
    const loginWith = (user: AuthUser): void => {
      service.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
      httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
        isSuccess: true,
        statusCode: 200,
        data: { accessToken: 'jwt', expiresAtUtc: FUTURE_EXPIRY, user },
      });
    };

    expect(service.roles()).toEqual([]);
    expect(service.hasAnyRole('admin')).toBe(false);

    loginWith(MOCK_USER);
    expect(service.roles()).toEqual([]);
    expect(service.hasAnyRole('user', 'admin')).toBe(false);

    loginWith({ ...MOCK_USER, roles: ['editor'] });
    expect(service.roles()).toEqual(['editor']);
    expect(service.hasAnyRole('admin', 'editor')).toBe(true);
    expect(service.hasAnyRole('admin')).toBe(false);
  });
  describe('refresh across tabs', () => {
    const REFRESH_URL = 'https://api.example.test/api/v1/auth/refresh';
    const session = (user: AuthUser = MOCK_USER): Record<string, unknown> => ({
      isSuccess: true,
      statusCode: 200,
      data: { user, accessToken: 'jwt-next', expiresAtUtc: FUTURE_EXPIRY },
    });
    const flushMicrotasks = (): Promise<unknown> =>
      new Promise((resolve) => setTimeout(resolve, 0));

    const stubLocks = (request: jest.Mock): void => {
      Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
    };

    afterEach(() => {
      delete (navigator as { locks?: unknown }).locks;
      jest.useRealTimers();
    });

    // Cenário: outra aba está renovando a sessão.
    // Objetivo: o POST /auth/refresh só sai quando a trava entre abas é concedida.
    it('should wait for the cross tab lock before refreshing', async () => {
      let grant: () => void = () => undefined;
      const request = jest.fn(
        (_name: string, _options: unknown, run: () => Promise<unknown>) =>
          new Promise((resolve, reject) => {
            grant = (): void => {
              run().then(resolve, reject);
            };
          }),
      );
      stubLocks(request);
      setupTestBed();
      let token: string | undefined;

      service.refreshAccessToken().subscribe((value) => (token = value));
      await flushMicrotasks();
      httpMock.expectNone(REFRESH_URL);
      grant();
      await flushMicrotasks();
      httpMock.expectOne(REFRESH_URL).flush(session());
      await flushMicrotasks();

      expect(request).toHaveBeenCalledWith(
        SESSION_REFRESH_LOCK_NAME,
        expect.anything(),
        expect.any(Function),
      );
      expect(token).toBe('jwt-next');
    });

    /** Trava que nunca é concedida: só o abandono da espera a encerra. */
    const busyLock = (): jest.Mock =>
      jest.fn(
        (_name: string, options: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            options.signal.addEventListener('abort', () => reject(new Error('AbortError')));
          }),
      );

    // Cenário: a aba que detém a trava congelou ou a fila está longa.
    // Objetivo: esta aba renova sem a trava, ainda dentro do prazo total.
    it('should refresh without the lock when another tab holds it for too long', async () => {
      jest.useFakeTimers();
      stubLocks(busyLock());
      setupTestBed();
      let token: string | undefined;

      service.refreshAccessToken().subscribe((value) => (token = value));
      await jest.advanceTimersByTimeAsync(SESSION_LOCK_WAIT_MS - 1);
      httpMock.expectNone(REFRESH_URL);
      await jest.advanceTimersByTimeAsync(1);
      httpMock.expectOne(REFRESH_URL).flush(session());
      await jest.advanceTimersByTimeAsync(0);

      expect(token).toBe('jwt-next');
    });

    // Cenário: espera pela vez somada a uma API lenta.
    // Objetivo: tudo cabe em SESSION_RESTORE_TIMEOUT_MS; depois disso nada autentica e a dica de sessão é mantida.
    it('should spend a single deadline on the lock wait and the request', async () => {
      jest.useFakeTimers();
      stubLocks(busyLock());
      setupTestBed();
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
      let failed = false;

      service.refreshAccessToken().subscribe({ error: () => (failed = true) });
      await jest.advanceTimersByTimeAsync(SESSION_LOCK_WAIT_MS);
      const request = httpMock.expectOne(REFRESH_URL);
      await jest.advanceTimersByTimeAsync(SESSION_RESTORE_TIMEOUT_MS - SESSION_LOCK_WAIT_MS);

      expect(failed).toBe(true);
      expect(request.cancelled).toBe(true);
      expect(service.isAuthenticated()).toBe(false);
      expect(localStorage.getItem(SESSION_HINT_STORAGE_KEY)).toBe('true');
    });

    // Cenário: sem a vez, o cookie enviado pode já ter sido trocado por outra aba e é recusado.
    // Objetivo: a dica de sessão fica, para a próxima carga tentar de novo.
    it('should keep the session hint when a refresh sent without the lock is rejected', async () => {
      jest.useFakeTimers();
      stubLocks(busyLock());
      setupTestBed();
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');

      service.refreshAccessToken().subscribe({ error: () => undefined });
      await jest.advanceTimersByTimeAsync(SESSION_LOCK_WAIT_MS);
      httpMock.expectOne(REFRESH_URL).flush({}, { status: 401, statusText: 'Unauthorized' });

      expect(localStorage.getItem(SESSION_HINT_STORAGE_KEY)).toBe('true');
    });

    // Cenário: navegador sem a API de travas.
    // Objetivo: a renovação segue direto, como antes.
    it('should refresh directly without lock support', () => {
      setupTestBed();
      let token: string | undefined;

      service.refreshAccessToken().subscribe((value) => (token = value));
      httpMock.expectOne(REFRESH_URL).flush(session());

      expect(token).toBe('jwt-next');
    });

    // Cenário: outra aba entrou com outra conta e o cookie desta renova para ela.
    // Objetivo: não devolver o token da outra conta à requisição pendente desta.
    it('should drop the session when the refresh returns another account', () => {
      setupTestBed();
      service.login({ loginOrEmail: MOCK_USER.login, password: 'Strong@123' }).subscribe();
      httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush(session());
      let failed = false;
      let token: string | undefined;

      service.refreshAccessToken().subscribe({
        next: (value) => (token = value),
        error: () => (failed = true),
      });
      httpMock.expectOne(REFRESH_URL).flush(session({ ...MOCK_USER, id: 77 }));

      expect(failed).toBe(true);
      expect(token).toBeUndefined();
      expect(service.isAuthenticated()).toBe(false);
    });
  });

  describe('browser storage scope', () => {
    const URL = 'https://api.example.test/api/v1/auth';
    const session = (user: AuthUser = MOCK_USER): Record<string, unknown> => ({
      isSuccess: true,
      statusCode: 200,
      data: { user, accessToken: 'jwt', expiresAtUtc: FUTURE_EXPIRY },
    });
    const scope = (): StorageScopeService => TestBed.inject(StorageScopeService);
    const signIn = (): void => {
      service.login({ loginOrEmail: MOCK_USER.login, password: 'Strong@123' }).subscribe();
      httpMock.expectOne(`${URL}/login`).flush(session());
    };
    const persistHints = (): void => {
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
      localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '1');
    };

    // Cenário: login, login externo e refresh autenticam uma conta.
    // Objetivo: os três caminhos ativam o escopo dela.
    it.each(['login', 'external', 'refresh'])('should activate the scope on %s', (path) => {
      // Arrange
      setupTestBed();

      // Act
      if (path === 'login') {
        signIn();
      } else if (path === 'external') {
        service.loginWithExternalProvider('Google', 'id-token').subscribe();
        httpMock.expectOne(`${URL}/external/google`).flush(session());
      } else {
        service.refreshAccessToken().subscribe();
        httpMock.expectOne(`${URL}/refresh`).flush(session());
      }

      // Assert
      expect(scope().userId()).toBe(1);
      expect(scope().preferenceUserId()).toBe(1);
      expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBe('1');
    });

    // Cenário: quem escuta a conta e a troca de escopo durante o login.
    // Objetivo: ordem listeners, semeadura, activate e só então o usuário visível.
    it('should run session listeners, seed and activate before exposing the user', () => {
      // Arrange
      localStorage.setItem(`${PREF_THEME_KEY}_anonymous`, '"dark"');
      setupTestBed();
      const events: string[] = [];
      service.onSessionUser(() => {
        events.push(`session:${scope().userId()}:${service.user()?.id ?? null}`);
      });
      scope().onPreferenceScopeChange(() => {
        const seeded = localStorage.getItem(`${PREF_THEME_KEY}_user_1`);
        events.push(`scope:${seeded}:${service.user()?.id ?? null}`);
      });

      // Act
      signIn();

      // Assert
      expect(events).toEqual(['session:null:null', 'scope:"dark":null']);
    });

    // Cenário: logout e limpeza de sessão com conta confirmada.
    // Objetivo: voltar ao anônimo e apagar o id persistido, mantendo a última conta.
    it.each(['logout', 'clearSession'])('should return to anonymous on %s', (action) => {
      // Arrange
      setupTestBed();
      signIn();

      // Act
      if (action === 'logout') {
        service.logout().subscribe();
        httpMock.expectOne(`${URL}/logout`).flush({ isSuccess: true, data: true });
      } else {
        service.clearSession();
      }

      // Assert
      expect(scope().userId()).toBeNull();
      expect(scope().preferenceUserId()).toBeNull();
      expect(scope().lastUserId).toBe(1);
      expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBeNull();
    });

    // Cenário: sessão expira durante o uso (refresh recusado).
    // Objetivo: preferências anônimas e id persistido removido.
    it('should return to anonymous when the session expires', () => {
      // Arrange
      setupTestBed();
      signIn();

      // Act
      service.refreshAccessToken().subscribe({ error: () => undefined });
      httpMock.expectOne(`${URL}/refresh`).flush({}, { status: 401, statusText: 'Unauthorized' });

      // Assert
      expect(scope().preferenceUserId()).toBeNull();
      expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBeNull();
    });

    // Cenário: falha de rede no refresh com conta já confirmada.
    // Objetivo: em memória volta a anônimo; o id persistido fica para a próxima carga.
    it('should keep only the persisted id when a signed in refresh loses the network', () => {
      // Arrange
      setupTestBed();
      signIn();

      // Act
      service.refreshAccessToken().subscribe({ error: () => undefined });
      httpMock.expectOne(`${URL}/refresh`).error(new ProgressEvent('error'));

      // Assert
      expect(scope().preferenceUserId()).toBeNull();
      expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBe('1');
    });

    // Cenário: outra aba entrou com outra conta.
    // Objetivo: esta aba fica anônima e não apaga o id persistido pela outra.
    it('should keep the persisted id when another tab switched accounts', () => {
      // Arrange
      setupTestBed();
      signIn();
      localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '77');

      // Act
      service.refreshAccessToken().subscribe({ error: () => undefined });
      httpMock.expectOne(`${URL}/refresh`).flush(session({ ...MOCK_USER, id: 77 }));

      // Assert
      expect(scope().userId()).toBeNull();
      expect(scope().preferenceUserId()).toBeNull();
      expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBe('77');
    });

    // Cenário: refresh do boot recusado pelo servidor.
    // Objetivo: anônimo e id persistido removido.
    it.each([400, 401, 403])('should forget the account when the boot gets %s', async (status) => {
      // Arrange
      persistHints();
      setupTestBed();

      // Act
      const boot = service.initializeSession();
      httpMock.expectOne(`${URL}/refresh`).flush({}, { status, statusText: 'Rejected' });
      await boot;

      // Assert
      expect(scope().userId()).toBeNull();
      expect(scope().preferenceUserId()).toBeNull();
      expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBeNull();
    });

    // Cenário: refresh do boot sem resposta útil (rede ou 5xx).
    // Objetivo: dados sensíveis sem conta; preferências seguem o id persistido.
    it.each([0, 500, 503])(
      'should keep the preference scope when the boot gets %s',
      async (status) => {
        // Arrange
        persistHints();
        setupTestBed();

        // Act
        const boot = service.initializeSession();
        httpMock.expectOne(`${URL}/refresh`).flush({}, { status, statusText: 'Unavailable' });
        await boot;

        // Assert
        expect(scope().userId()).toBeNull();
        expect(scope().preferenceUserId()).toBe(1);
        expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBe('1');
      },
    );

    // Cenário: refresh do boot estoura o prazo.
    // Objetivo: preferências seguem o id persistido.
    it('should keep the preference scope when the boot refresh times out', async () => {
      // Arrange
      jest.useFakeTimers();
      persistHints();
      setupTestBed();

      // Act
      const boot = service.initializeSession();
      httpMock.expectOne(`${URL}/refresh`);
      await jest.advanceTimersByTimeAsync(SESSION_RESTORE_TIMEOUT_MS + 1);
      await boot;
      jest.useRealTimers();

      // Assert
      expect(scope().userId()).toBeNull();
      expect(scope().preferenceUserId()).toBe(1);
    });

    // Cenário: o servidor recusa a sessão já no boot, ou a rede falha, com cache de perfil guardado.
    // Objetivo: só a recusa apaga o cache da conta indicada; o rascunho dela fica.
    it.each([
      [400, true],
      [401, true],
      [403, true],
      [0, false],
      [503, false],
    ])('should handle the profile cache on boot refresh status %i', async (status, isRemoved) => {
      // Arrange
      persistHints();
      const cacheKey = `${USER_PROFILE_ENCRYPTED_CACHE_KEY}_user_1`;
      const draftKey = 'kcm_checklist_autosave_enc_v1_user_1';
      localStorage.setItem(cacheKey, 'cipher');
      localStorage.setItem(draftKey, 'cipher');
      setupTestBed();

      // Act
      const boot = service.initializeSession();
      httpMock.expectOne(`${URL}/refresh`).flush({}, { status, statusText: 'x' });
      await boot;

      // Assert
      expect(localStorage.getItem(cacheKey) === null).toBe(isRemoved);
      expect(localStorage.getItem(draftKey)).not.toBeNull();
    });

    // Cenário: serviços reais de autenticação, idioma, preferências e escopo juntos.
    // Objetivo: nenhum ciclo de injeção.
    it('should resolve the services without a dependency cycle', () => {
      // Arrange
      setupTestBed();

      // Act
      const resolved = [
        TestBed.inject(I18nService),
        TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN),
        TestBed.inject(ScopedStorageMaintenanceService),
        scope(),
      ];

      // Assert
      expect(resolved.every(Boolean)).toBe(true);
    });
  });
});
