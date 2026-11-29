import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { LoginResponse } from '../../../../core/models';
import { API_BASE_URL, UiFeedbackHostService } from '../../../../core/services';
import { SigninPageComponent } from './signin-page.component';

describe('SigninPageComponent', () => {
  let fixture: ComponentFixture<SigninPageComponent>;
  let router: Router;
  let httpMock: HttpTestingController;
  let feedbackMock: jest.Mocked<Pick<UiFeedbackHostService, 'success' | 'error'>>;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    feedbackMock = { success: jest.fn(), error: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [SigninPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: UiFeedbackHostService, useValue: feedbackMock },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authLoginSuccess: 'Login realizado com sucesso!',
        authLoginTitle: 'Entrar',
        authNoAccountPrompt: 'Não tem cadastro?',
        authNoAccountCta: 'Clique aqui',
        authBack: 'Voltar',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(SigninPageComponent);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should navigate to /sign_up when register switch is clicked', () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-switch-to-register-btn"]')!.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/sign_up']);
  });

  it('should login and navigate to dashboard', async () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    const identifier = hostEl.querySelector<HTMLInputElement>('#kcm-login-identifier')!;
    const password = hostEl.querySelector<HTMLInputElement>('#kcm-login-password')!;
    identifier.value = 'user.kink';
    identifier.dispatchEvent(new Event('input'));
    password.value = 'Strong@123';
    password.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    const futureExpiry = new Date(Date.now() + 3600_000).toISOString();
    const loginPayload: LoginResponse = {
      accessToken: 'jwt-token',
      refreshToken: 'refresh-token',
      expiresAtUtc: futureExpiry,
      refreshTokenExpiresAtUtc: futureExpiry,
      user: {
        id: 2,
        login: 'user.kink',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        lastLoginAt: null,
      },
    };

    hostEl.querySelector('app-auth-login-form form')!.dispatchEvent(new Event('submit'));
    const loginReq = httpMock.expectOne('https://api.example.test/api/v1/auth/login');
    loginReq.flush({ isSuccess: true, statusCode: 200, data: loginPayload });
    await fixture.whenStable();

    const syncReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    syncReq.flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(feedbackMock.success).toHaveBeenCalledWith('Login realizado com sucesso!');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });
});
