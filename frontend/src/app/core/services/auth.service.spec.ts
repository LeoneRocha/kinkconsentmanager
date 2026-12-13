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
import { APP_ROUTE_URLS } from '../routes';
import { AUTH_SESSION_STORAGE_KEY, AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';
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

  // Cenário: Falha silenciosa de initializeSession() quando não há cookie HttpOnly válido.
  // Objetivo: Permanecer não autenticado sem exibir mensagem de erro na UI.
  it('should fail silently in initializeSession() when refresh returns 401', async () => {
    setupTestBed();
    const initPromise = service.initializeSession();

    const refreshReq = httpMock.expectOne('https://api.example.test/api/v1/auth/refresh');
    refreshReq.flush({}, { status: 401, statusText: 'Unauthorized' });

    await initPromise;
    expect(service.isAuthenticated()).toBe(false);
    expect(service.errorMessage()).toBeNull();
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
});
