import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthApiError, AuthUser, ExternalLoginResponse } from '../models';
import { AUTH_SESSION_STORAGE_KEY, AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';

const EXTERNAL_USER: AuthUser = {
  id: 7,
  login: 'user_ab12cd34',
  isActive: true,
  createdAt: '2026-12-06T00:00:00Z',
  hasPassword: false,
  hasEmail: false,
  linkedProviders: ['Google'],
};

const FUTURE_EXPIRY = new Date(Date.now() + 3600_000).toISOString();

describe('AuthService (external identity)', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
      ],
    });
    TestBed.inject(TranslateService).setTranslation('en-US', {
      ui: {
        authErrorLoginFailed: 'Login failed.',
        authErrorUnexpected: 'Unexpected.',
        authExternalError: 'Identity not confirmed.',
        authExternalAccountInactive: 'Inactive.',
        authExternalNotSupported: 'Not supported.',
        authExternalTooManyAttempts: 'Too many.',
        authExternalUnavailable: 'Unavailable.',
      },
    });
    TestBed.inject(TranslateService).use('en-US');
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should POST the id_token to auth/external/google with withCredentials and keep session in memory', () => {
    // Cenário: GA-F1 — login externo bem-sucedido criando conta nova.
    // Objetivo: URL por provedor, payload apenas { idToken }, withCredentials, zero localStorage/sessionStorage.
    let result: ExternalLoginResponse | undefined;
    service
      .loginWithExternalProvider('Google', 'header.payload.sig')
      .subscribe((r) => (result = r));

    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/external/google');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({ idToken: 'header.payload.sig' });
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({
      isSuccess: true,
      data: {
        accessToken: 'access',
        refreshToken: '',
        expiresAtUtc: FUTURE_EXPIRY,
        refreshTokenExpiresAtUtc: FUTURE_EXPIRY,
        user: EXTERNAL_USER,
        isNewAccount: true,
      },
    });

    expect(result?.isNewAccount).toBe(true);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.accessToken()).toBe('access');
    expect(service.user()?.linkedProviders).toEqual(['Google']);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it.each([
    [401, 'Identity not confirmed.'],
    [403, 'Inactive.'],
    [404, 'Not supported.'],
    [429, 'Too many.'],
    [503, 'Unavailable.'],
    [500, 'Unexpected.'],
  ])('should map HTTP %s to a localized AuthApiError', (status, message) => {
    let caught: AuthApiError | undefined;
    service
      .loginWithExternalProvider('Google', 'tok')
      .subscribe({ error: (e: AuthApiError) => (caught = e) });

    httpMock
      .expectOne('https://api.example.test/api/v1/auth/external/google')
      .flush(
        { isSuccess: false, messageKey: 'Auth.ExternalTokenInvalid' },
        { status, statusText: 'x' },
      );

    expect(caught).toBeInstanceOf(AuthApiError);
    expect(caught?.status).toBe(status);
    expect(caught?.message).toBe(message);
    expect(service.errorMessage()).toBe(message);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.isLoading()).toBe(false);
  });

  it('should update the session user without touching tokens', () => {
    service.loginWithExternalProvider('Google', 'tok').subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/external/google').flush({
      data: {
        accessToken: 'access',
        refreshToken: 'refresh',
        expiresAtUtc: FUTURE_EXPIRY,
        refreshTokenExpiresAtUtc: FUTURE_EXPIRY,
        user: EXTERNAL_USER,
        isNewAccount: false,
      },
    });

    service.updateCurrentUser({ ...EXTERNAL_USER, login: 'renamed' });

    expect(service.user()?.login).toBe('renamed');
    expect(service.accessToken()).toBe('access');
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('should ignore updateCurrentUser without an active session', () => {
    service.updateCurrentUser(EXTERNAL_USER);

    expect(service.user()).toBeNull();
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });
});
