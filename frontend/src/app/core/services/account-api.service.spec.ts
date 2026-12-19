import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { ACCOUNT_MESSAGE_KEYS, AccountApiError } from '../models';
import { AccountApiService } from './account-api.service';
import { API_BASE_URL } from './base-data.service';
import { I18nService } from './i18n.service';

describe('AccountApiService', () => {
  let service: AccountApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
      ],
    });

    TestBed.inject(TranslateService).setTranslation('en-US', {
      profile: {
        account: {
          changePassword: { errorFallback: 'Could not change password.' },
          delete: { errorFallback: 'Could not delete account.' },
          terms: { errorFallback: 'Could not accept terms.' },
          errors: {
            currentPasswordInvalid: 'Current password is incorrect.',
            newPasswordMustDiffer: 'New password must be different.',
            deleteConfirmationInvalid: 'Type DELETE to confirm.',
            userNotFound: 'Account not found.',
          },
        },
      },
    });

    service = TestBed.inject(AccountApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.inject(I18nService).clearSavedLanguage();
  });

  it('should call POST /api/v1/account/password and succeed on 200', () => {
    // Cenário: Troca de senha com sucesso.
    // Objetivo: Verificar método POST, URL, headers e unwrap sem erros.
    let completed = false;
    service
      .changePassword({
        currentPassword: 'OldStr0ng!1',
        newPassword: 'NewStr0ng!2',
        confirmPassword: 'NewStr0ng!2',
      })
      .subscribe({
        complete: () => {
          completed = true;
        },
      });

    const req = httpMock.expectOne('https://api.example.test/api/v1/account/password');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Accept-Language')).toBe('en-US');
    req.flush({
      isSuccess: true,
      statusCode: 200,
      messageKey: ACCOUNT_MESSAGE_KEYS.passwordChanged,
      data: true,
    });

    expect(completed).toBe(true);
  });

  it('should map 401 CurrentPasswordInvalid to localized AccountApiError', () => {
    let caught: AccountApiError | undefined;
    service
      .changePassword({
        currentPassword: 'Wrong!1',
        newPassword: 'NewStr0ng!2',
        confirmPassword: 'NewStr0ng!2',
      })
      .subscribe({
        error: (err: AccountApiError) => {
          caught = err;
        },
      });

    const req = httpMock.expectOne('https://api.example.test/api/v1/account/password');
    req.flush(
      {
        isSuccess: false,
        statusCode: 401,
        messageKey: ACCOUNT_MESSAGE_KEYS.currentPasswordInvalid,
      },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(caught).toBeInstanceOf(AccountApiError);
    expect(caught?.status).toBe(401);
    expect(caught?.messageKey).toBe(ACCOUNT_MESSAGE_KEYS.currentPasswordInvalid);
    expect(caught?.message).toBe('Current password is incorrect.');
  });

  it('should call DELETE /api/v1/account with JSON body and succeed on 200', () => {
    let completed = false;
    service
      .deleteAccount({
        currentPassword: 'Str0ng!Password1',
        confirmation: 'DELETE',
      })
      .subscribe({
        complete: () => {
          completed = true;
        },
      });

    const req = httpMock.expectOne('https://api.example.test/api/v1/account');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toEqual({
      currentPassword: 'Str0ng!Password1',
      confirmation: 'DELETE',
    });
    req.flush({
      isSuccess: true,
      statusCode: 200,
      messageKey: ACCOUNT_MESSAGE_KEYS.deleted,
      data: true,
    });

    expect(completed).toBe(true);
  });

  it('should map 422 DeleteConfirmationInvalid on deleteAccount', () => {
    let caught: AccountApiError | undefined;
    service
      .deleteAccount({
        currentPassword: 'Str0ng!Password1',
        confirmation: 'NO',
      })
      .subscribe({
        error: (err: AccountApiError) => {
          caught = err;
        },
      });

    const req = httpMock.expectOne('https://api.example.test/api/v1/account');
    req.flush(
      {
        isSuccess: false,
        statusCode: 422,
        messageKey: ACCOUNT_MESSAGE_KEYS.deleteFailed,
        errors: [{ code: ACCOUNT_MESSAGE_KEYS.deleteConfirmationInvalid }],
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );

    expect(caught).toBeInstanceOf(AccountApiError);
    expect(caught?.status).toBe(422);
    expect(caught?.message).toBe('Type DELETE to confirm.');
  });

  // Cenário: Aceite dos Termos com o app exibido em es-ES.
  // Objetivo: O corpo da requisição leva o idioma realmente exibido (termsLanguage).
  it('should call POST /api/v1/account/terms/accept and return updated user', () => {
    TestBed.inject(I18nService).setLanguage('es-ES');
    let returnedLogin: string | undefined;
    service.acceptTerms('1.0.0').subscribe((user) => {
      returnedLogin = user.login;
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/account/terms/accept');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      accepted: true,
      consentVersion: '1.0.0',
      termsLanguage: 'es-ES',
    });
    req.flush({
      isSuccess: true,
      statusCode: 200,
      messageKey: ACCOUNT_MESSAGE_KEYS.termsAccepted,
      data: {
        id: 10,
        login: 'ext_user',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        hasAcceptedCurrentTerms: true,
      },
    });

    expect(returnedLogin).toBe('ext_user');
  });

  // Cenário: Aceite dos Termos sem versão explícita (fluxo da tela /terms/accept).
  // Objetivo: Enviar a versão vigente do environment (1.1.0), a mesma exigida pelo backend; senão haveria recusa ou repetição.
  it('should send the environment current terms version when none is given', () => {
    service.acceptTerms().subscribe();

    const req = httpMock.expectOne('https://api.example.test/api/v1/account/terms/accept');
    expect(req.request.body.consentVersion).toBe('1.1.0');
    req.flush({
      isSuccess: true,
      statusCode: 200,
      messageKey: ACCOUNT_MESSAGE_KEYS.termsAccepted,
      data: {
        id: 10,
        login: 'ext_user',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        hasAcceptedCurrentTerms: true,
      },
    });
  });
});
