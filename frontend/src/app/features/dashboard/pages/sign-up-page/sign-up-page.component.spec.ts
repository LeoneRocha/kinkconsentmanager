import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { API_BASE_URL, UiFeedbackHostService } from '../../../../core/services';
import { SignUpPageComponent } from './sign-up-page.component';

describe('SignUpPageComponent', () => {
  let fixture: ComponentFixture<SignUpPageComponent>;
  let router: Router;
  let httpMock: HttpTestingController;
  let feedbackMock: jest.Mocked<Pick<UiFeedbackHostService, 'success' | 'error'>>;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    feedbackMock = { success: jest.fn(), error: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [SignUpPageComponent],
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
        authRegisterSuccess: 'Cadastro concluído!',
        authRegisterTitle: 'Criar conta',
        authHaveAccountPrompt: 'Já tem conta?',
        authHaveAccountCta: 'Fazer login',
        authBack: 'Voltar',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(SignUpPageComponent);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should navigate to /signin when login switch is clicked', () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-switch-to-login-btn"]')!.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/signin']);
  });

  it('should register and navigate to /signin with login query param', async () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    const regLogin = hostEl.querySelector<HTMLInputElement>('#kcm-register-login')!;
    const regEmail = hostEl.querySelector<HTMLInputElement>('#kcm-register-email')!;
    const regPass = hostEl.querySelector<HTMLInputElement>('#kcm-register-password')!;
    const regConfirm = hostEl.querySelector<HTMLInputElement>('#kcm-register-confirm-password')!;

    regLogin.value = 'user.kink';
    regLogin.dispatchEvent(new Event('input'));
    regEmail.value = 'user.kink@kinkconsentmanager.local';
    regEmail.dispatchEvent(new Event('input'));
    regPass.value = 'Strong@123';
    regPass.dispatchEvent(new Event('input'));
    regConfirm.value = 'Strong@123';
    regConfirm.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    hostEl.querySelector('app-auth-register-form form')!.dispatchEvent(new Event('submit'));
    const registerReq = httpMock.expectOne('https://api.example.test/api/v1/auth/register');
    registerReq.flush({
      isSuccess: true,
      statusCode: 201,
      data: {
        id: 2,
        login: 'user.kink',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        lastLoginAt: null,
      },
    });
    await fixture.whenStable();

    expect(feedbackMock.success).toHaveBeenCalledWith('Cadastro concluído!');
    expect(navigateSpy).toHaveBeenCalledWith(['/signin'], {
      queryParams: { login: 'user.kink' },
      state: { login: 'user.kink' },
    });
  });
});
