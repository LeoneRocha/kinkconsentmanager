import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { AuthUser } from '../models';
import { API_BASE_URL, AUTH_SESSION_STORAGE_KEY, AuthService } from '../services';
import { authInterceptor } from './auth.interceptor';

const MOCK_USER: AuthUser = {
  id: 1,
  login: 'user.kink',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
};

describe('authInterceptor (external identity)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);

    authService.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: MOCK_USER,
        accessToken: 'access-token',
        expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
      },
    });
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    jest.restoreAllMocks();
  });

  it('should treat auth/external/{provider} as public (no Bearer, no refresh on 401)', () => {
    const refreshSpy = jest.spyOn(authService, 'refreshAccessToken');
    http.post('https://api.example.test/api/v1/auth/external/google', { idToken: 't' }).subscribe({
      error: () => undefined,
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/external/google');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(
      { messageKey: 'Auth.ExternalTokenInvalid' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(refreshSpy).not.toHaveBeenCalled();
  });

  it('should attach Bearer to account/external-logins (protected)', () => {
    http.post('https://api.example.test/api/v1/account/external-logins/google', {}).subscribe();

    const req = httpMock.expectOne(
      'https://api.example.test/api/v1/account/external-logins/google',
    );
    expect(req.request.headers.get('Authorization')).toBe('Bearer access-token');
    req.flush({});
  });

  it.each([
    'Auth.ExternalReauthMismatch',
    'Auth.ExternalReauthExpired',
    'Auth.ExternalTokenInvalid',
  ])('should not refresh the access token when a protected call returns 401 %s', (messageKey) => {
    const refreshSpy = jest.spyOn(authService, 'refreshAccessToken');
    let status = 0;
    http
      .request('DELETE', 'https://api.example.test/api/v1/account', { body: {} })
      .subscribe({ error: (e: { status: number }) => (status = e.status) });

    httpMock
      .expectOne('https://api.example.test/api/v1/account')
      .flush({ messageKey }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(refreshSpy).not.toHaveBeenCalled();
  });
});
