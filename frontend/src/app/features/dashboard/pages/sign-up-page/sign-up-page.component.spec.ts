import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../../../../core/repositories';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import {
  API_BASE_URL,
  TermsAcceptanceModalService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { SignUpPageComponent } from './sign-up-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('SignUpPageComponent', () => {
  let fixture: ComponentFixture<SignUpPageComponent>;
  let router: Router;
  let httpMock: HttpTestingController;
  let feedbackMock: jest.Mocked<Pick<UiFeedbackHostService, 'success' | 'error'>>;

  beforeEach(async () => {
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
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authRegisterSuccess: 'Cadastro concluído!',
        authRegisterTitle: 'Criar conta',
        authHaveAccountPrompt: 'Já tem conta?',
        authHaveAccountCta: 'Fazer login',
        authBack: 'Voltar',
        authRegisterPendingActivation: 'Verifique seu e-mail.',
        authAccountPendingActivation: 'Conta pendente de ativação.',
        authResendActivationSuccess: 'Reenvio aceito.',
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
    clearBrowserStorage();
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
    const regTerms = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="auth-register-accept-terms"]',
    )!;

    regLogin.value = 'user.kink';
    regLogin.dispatchEvent(new Event('input'));
    regEmail.value = 'user.kink@kinkconsentmanager.local';
    regEmail.dispatchEvent(new Event('input'));
    regPass.value = 'Strong@123';
    regPass.dispatchEvent(new Event('input'));
    regConfirm.value = 'Strong@123';
    regConfirm.dispatchEvent(new Event('input'));
    regTerms.checked = true;
    regTerms.dispatchEvent(new Event('change'));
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

  async function submitRegisterForm(): Promise<HTMLElement> {
    const hostEl = fixture.nativeElement as HTMLElement;
    const fields: [string, string][] = [
      ['#kcm-register-login', 'user.kink'],
      ['#kcm-register-email', 'user.kink@kinkconsentmanager.local'],
      ['#kcm-register-password', 'Strong@123'],
      ['#kcm-register-confirm-password', 'Strong@123'],
    ];
    for (const [selector, value] of fields) {
      const input = hostEl.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    const regTerms = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="auth-register-accept-terms"]',
    )!;
    regTerms.checked = true;
    regTerms.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    hostEl.querySelector('app-auth-register-form form')!.dispatchEvent(new Event('submit'));
    return hostEl;
  }

  it('should open terms reader modal when read terms link is clicked', () => {
    const termsModal = TestBed.inject(TermsAcceptanceModalService);
    const openSpy = jest.spyOn(termsModal, 'openTermsReader').mockImplementation(() => undefined);
    const hostEl = fixture.nativeElement as HTMLElement;

    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="auth-register-read-terms-btn"]')!
      .click();

    expect(openSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Cadastro retorna 201 pendente de ativação (Auth.UserRegisteredPendingActivation, sem JWT).
  // Objetivo: Não navegar para /signin, exibir painel de reenvio com o e-mail digitado e permitir reenviar.
  it('should show resend panel with typed email when registration is pending activation', async () => {
    // Arrange
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = await submitRegisterForm();

    // Act
    httpMock.expectOne('https://api.example.test/api/v1/auth/register').flush({
      isSuccess: true,
      statusCode: 201,
      messageKey: 'Auth.UserRegisteredPendingActivation',
    });
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(feedbackMock.success).toHaveBeenCalledWith('Verifique seu e-mail.');
    expect(hostEl.querySelector('app-auth-register-form')).toBeNull();
    expect(hostEl.querySelector('[data-testid="auth-resend-info"]')?.textContent).toContain(
      'Verifique seu e-mail.',
    );
    expect(hostEl.querySelector<HTMLInputElement>('#kcm-resend-email')!.value).toBe(
      'user.kink@kinkconsentmanager.local',
    );
    expect(TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).keys('local')).not.toContain(
      'kcm_auth_session_v1',
    );

    // Act — reenvio
    hostEl
      .querySelector('app-auth-resend-activation-form form')!
      .dispatchEvent(new Event('submit'));
    const resendReq = httpMock.expectOne('https://api.example.test/api/v1/auth/activate/resend');
    expect(resendReq.request.body).toEqual({ email: 'user.kink@kinkconsentmanager.local' });
    resendReq.flush({ isSuccess: true, statusCode: 200 });
    await fixture.whenStable();

    // Assert
    expect(feedbackMock.success).toHaveBeenCalledWith('Reenvio aceito.');
  });

  // Cenário: Cadastro conflita com conta pendente (409 Auth.AccountPendingActivation).
  // Objetivo: Tratar como pendência (painel de reenvio), sem erro genérico e sem toast de cadastro concluído.
  it('should show resend panel when registration conflicts with a pending account', async () => {
    // Arrange
    const hostEl = await submitRegisterForm();

    // Act
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/register')
      .flush(
        { isSuccess: false, messageKey: 'Auth.AccountPendingActivation' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    expect(feedbackMock.success).not.toHaveBeenCalled();
    expect(hostEl.querySelector('app-auth-resend-activation-form')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="auth-resend-info"]')?.textContent).toContain(
      'Conta pendente de ativação.',
    );
    expect(hostEl.querySelector('[role="alert"]')).toBeNull();
  });
});
