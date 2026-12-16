import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AccountApiError, AuthUser } from '../models';
import { AccountApiService } from './account-api.service';
import { AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';

const USER: AuthUser = {
  id: 3,
  login: 'alice',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  hasPassword: true,
  hasEmail: true,
  linkedProviders: ['Google'],
};

describe('AccountApiService (external identity)', () => {
  let service: AccountApiService;
  let httpMock: HttpTestingController;
  let auth: {
    getRefreshToken: jest.Mock;
    updateCurrentUser: jest.Mock;
    user: ReturnType<typeof signal>;
  };

  beforeEach(() => {
    auth = {
      getRefreshToken: jest.fn(() => 'current-refresh'),
      updateCurrentUser: jest.fn(),
      user: signal(null),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: AuthService, useValue: auth },
      ],
    });
    TestBed.inject(TranslateService).setTranslation('en-US', {
      profile: {
        account: {
          linkedAccounts: { errorFallback: 'Linked accounts failed.' },
          changeLogin: { errorFallback: 'Change login failed.' },
          delete: { errorFallback: 'Delete failed.' },
          errors: {
            loginAlreadyExists: 'Username taken.',
            externalAlreadyLinkedToAnotherAccount: 'Linked elsewhere.',
            externalUnlinkWouldLockAccount: 'Only sign-in method.',
            externalReauthExpired: 'Reauth expired.',
          },
        },
      },
    });
    TestBed.inject(TranslateService).use('en-US');
    service = TestBed.inject(AccountApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should link via POST account/external-logins/google and update the session user', () => {
    let result: AuthUser | undefined;
    service.linkExternalProvider('Google', 'id-token').subscribe((u) => (result = u));

    const req = httpMock.expectOne(
      'https://api.example.test/api/v1/account/external-logins/google',
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ idToken: 'id-token' });
    req.flush({ isSuccess: true, data: USER });

    expect(result).toEqual(USER);
    expect(auth.updateCurrentUser).toHaveBeenCalledWith(USER);
  });

  it('should send empty body with withCredentials when unlinking (cookie carries refresh token)', () => {
    service.unlinkExternalProvider('Google').subscribe();

    const req = httpMock.expectOne(
      'https://api.example.test/api/v1/account/external-logins/google',
    );
    expect(req.request.method).toBe('DELETE');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({});
    req.flush({ isSuccess: true, data: { ...USER, linkedProviders: [] } });

    expect(auth.updateCurrentUser).toHaveBeenCalledWith({ ...USER, linkedProviders: [] });
  });

  it('UnlinkAll_WithoutConfirmation_ShouldDeleteExternalLoginsWithEmptyBodyAndNoQuery', () => {
    // Cenário: conta com senha desvincula todos os provedores. Objetivo: sem query de exclusão e sessão atualizada.
    service.unlinkAllExternalProviders().subscribe();

    const req = httpMock.expectOne('https://api.example.test/api/v1/account/external-logins');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.params.has('confirmAccountDeletion')).toBe(false);
    expect(req.request.body).toEqual({});
    req.flush({ isSuccess: true, data: { ...USER, linkedProviders: [] } });

    expect(auth.updateCurrentUser).toHaveBeenCalledWith({ ...USER, linkedProviders: [] });
  });

  it('UnlinkAll_WithAccountDeletionConfirmation_ShouldSendQueryAndFreshIdToken', () => {
    // Cenário: conta sem senha confirma a exclusão com novo id_token. Objetivo: query true e corpo com a reautenticação.
    service
      .unlinkAllExternalProviders({ externalProvider: 'Google', externalIdToken: 'fresh' })
      .subscribe();

    const req = httpMock.expectOne(
      'https://api.example.test/api/v1/account/external-logins?confirmAccountDeletion=true',
    );
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toEqual({ externalProvider: 'Google', externalIdToken: 'fresh' });
    req.flush({ isSuccess: true, data: { ...USER, linkedProviders: [], accountDeleted: true } });
  });

  it('Unlink_WithAccountDeletionConfirmation_ShouldMapAccountDeletedAndSkipSessionUpdate', () => {
    // Cenário: a resposta indica conta excluída. Objetivo: expor accountDeleted e não regravar o usuário na sessão.
    let result: AuthUser | undefined;
    service
      .unlinkExternalProvider('Google', { externalProvider: 'Google', externalIdToken: 'fresh' })
      .subscribe((user) => (result = user));

    const req = httpMock.expectOne(
      'https://api.example.test/api/v1/account/external-logins/google?confirmAccountDeletion=true',
    );
    expect(req.request.body).toEqual({ externalProvider: 'Google', externalIdToken: 'fresh' });
    req.flush({ isSuccess: true, data: { ...USER, linkedProviders: [], accountDeleted: true } });

    expect(result?.accountDeleted).toBe(true);
    expect(auth.updateCurrentUser).not.toHaveBeenCalled();
  });

  it('UnlinkAll_WhenServerReturnsUnprocessable_ShouldLocalizeError', () => {
    // Cenário: 422 por tentar apagar a conta sem confirmação. Objetivo: erro tipado e localizado, sem tocar na sessão.
    let caught: AccountApiError | undefined;
    service.unlinkAllExternalProviders().subscribe({ error: (e: AccountApiError) => (caught = e) });

    httpMock
      .expectOne('https://api.example.test/api/v1/account/external-logins')
      .flush(
        { isSuccess: false, messageKey: 'Auth.ExternalUnlinkWouldLockAccount' },
        { status: 422, statusText: 'x' },
      );

    expect(caught).toBeInstanceOf(AccountApiError);
    expect(caught?.status).toBe(422);
    expect(auth.updateCurrentUser).not.toHaveBeenCalled();
  });

  it('should PATCH account/login and update the session user', () => {
    service.changeLogin({ login: 'new_login' }).subscribe();

    const req = httpMock.expectOne('https://api.example.test/api/v1/account/login');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ login: 'new_login' });
    req.flush({ isSuccess: true, data: { ...USER, login: 'new_login' } });

    expect(auth.updateCurrentUser).toHaveBeenCalledWith({ ...USER, login: 'new_login' });
  });

  it('should refresh the current user from auth/me', () => {
    service.refreshCurrentUser().subscribe();

    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/me');
    expect(req.request.method).toBe('GET');
    req.flush({ isSuccess: true, data: USER });

    expect(auth.updateCurrentUser).toHaveBeenCalledWith(USER);
  });

  it('should send the external re-auth payload on delete', () => {
    service
      .deleteAccount({
        confirmation: 'DELETE',
        externalProvider: 'Google',
        externalIdToken: 'fresh',
      })
      .subscribe();

    const req = httpMock.expectOne('https://api.example.test/api/v1/account');
    expect(req.request.body).toEqual({
      confirmation: 'DELETE',
      externalProvider: 'Google',
      externalIdToken: 'fresh',
    });
    req.flush({ isSuccess: true, data: true });
  });

  it.each([
    ['login', 409, 'Auth.LoginAlreadyExists', 'Username taken.'],
    ['link', 409, 'Auth.ExternalAlreadyLinkedToAnotherAccount', 'Linked elsewhere.'],
    ['unlink', 422, 'Auth.ExternalUnlinkWouldLockAccount', 'Only sign-in method.'],
    ['delete', 401, 'Auth.ExternalReauthExpired', 'Reauth expired.'],
  ])('should localize %s error %s %s', (operation, status, messageKey, message) => {
    let caught: AccountApiError | undefined;
    const onError = { error: (e: AccountApiError) => (caught = e) };
    let url = 'https://api.example.test/api/v1/account';
    switch (operation) {
      case 'login':
        service.changeLogin({ login: 'taken' }).subscribe(onError);
        url += '/login';
        break;
      case 'link':
        service.linkExternalProvider('Google', 't').subscribe(onError);
        url += '/external-logins/google';
        break;
      case 'unlink':
        service.unlinkExternalProvider('Google').subscribe(onError);
        url += '/external-logins/google';
        break;
      default:
        service
          .deleteAccount({
            confirmation: 'DELETE',
            externalProvider: 'Google',
            externalIdToken: 't',
          })
          .subscribe(onError);
    }

    httpMock.expectOne(url).flush({ isSuccess: false, messageKey }, { status, statusText: 'x' });

    expect(caught).toBeInstanceOf(AccountApiError);
    expect(caught?.message).toBe(message);
    expect(caught?.messageKey).toBe(messageKey);
    expect(auth.updateCurrentUser).not.toHaveBeenCalled();
  });
});
