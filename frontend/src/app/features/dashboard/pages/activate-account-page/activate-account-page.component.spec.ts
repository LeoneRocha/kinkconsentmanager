import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { API_BASE_URL, UiFeedbackHostService } from '../../../../core/services';
import { ActivateAccountPageComponent } from './activate-account-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('ActivateAccountPageComponent', () => {
  let fixture: ComponentFixture<ActivateAccountPageComponent>;
  let router: Router;
  let httpMock: HttpTestingController;
  let feedbackMock: jest.Mocked<Pick<UiFeedbackHostService, 'success' | 'error'>>;
  let hostEl: HTMLElement;

  async function setup(queryParams: Record<string, string>): Promise<void> {
    feedbackMock = { success: jest.fn(), error: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [ActivateAccountPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: UiFeedbackHostService, useValue: feedbackMock },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } },
        },
      ],
    }).compileComponents();
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authActivateTitle: 'Ativação de conta',
        authActivateLoading: 'Ativando...',
        authActivateSuccess: 'Conta ativada.',
        authActivateGoToSignIn: 'Ir para o login',
        authActivateExpired: 'Link expirado.',
        authActivateInvalid: 'Link inválido.',
        authResendActivationSuccess: 'Reenvio aceito.',
        authErrorActivateFailed: 'Falha ao ativar.',
        authErrorResendFailed: 'Falha ao reenviar.',
        authErrorUnexpected: 'Erro inesperado.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(ActivateAccountPageComponent);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    hostEl = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  afterEach(() => {
    httpMock.verify();
    clearBrowserStorage();
  });

  // Cenário: Link do e-mail com token válido.
  // Objetivo: Garantir loading, POST em activate com o token, estado de sucesso e CTA para /signin.
  it('should activate account with token from query and show success CTA to signin', async () => {
    // Arrange
    await setup({ token: 'valid-token' });
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    expect(hostEl.querySelector('[data-testid="activate-loading"]')).not.toBeNull();

    // Act
    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/activate');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ token: 'valid-token' });
    req.flush({ isSuccess: true, statusCode: 200, messageKey: 'Auth.AccountActivated' });
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    expect(hostEl.querySelector('[data-testid="activate-success"]')?.textContent).toContain(
      'Conta ativada.',
    );
    expect(feedbackMock.success).toHaveBeenCalledWith('Conta ativada.');

    hostEl.querySelector<HTMLButtonElement>('[data-testid="activate-go-signin-btn"]')!.click();
    expect(navigateSpy).toHaveBeenCalledWith(['/signin']);
  });

  // Cenário: Token expirado (410 Auth.ActivationTokenExpired) seguido de reenvio do link.
  // Objetivo: Exibir mensagem de expiração com o formulário de reenvio e aceitar o reenvio via HTTP.
  it('should show expired message with resend form and resend activation', async () => {
    // Arrange
    await setup({ token: 'old-token' });

    // Act — ativação falha
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/activate')
      .flush(
        { isSuccess: false, messageKey: 'Auth.ActivationTokenExpired' },
        { status: 410, statusText: 'Gone' },
      );
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert — expirado + resend
    expect(hostEl.querySelector('[data-testid="activate-success"]')).toBeNull();
    expect(hostEl.querySelector('app-auth-resend-activation-form')).not.toBeNull();
    expect(hostEl.querySelector('[role="alert"]')?.textContent).toContain('Link expirado.');

    // Act — reenvio
    const emailInput = hostEl.querySelector<HTMLInputElement>('#kcm-resend-email')!;
    emailInput.value = 'user@example.com';
    emailInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    hostEl
      .querySelector('app-auth-resend-activation-form form')!
      .dispatchEvent(new Event('submit'));
    const resendReq = httpMock.expectOne('https://api.example.test/api/v1/auth/activate/resend');
    expect(resendReq.request.body).toEqual({ email: 'user@example.com' });
    resendReq.flush({
      isSuccess: true,
      statusCode: 200,
      messageKey: 'Auth.ActivationResendAccepted',
    });
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert — reenvio aceito
    expect(feedbackMock.success).toHaveBeenCalledWith('Reenvio aceito.');
    expect(hostEl.querySelector('[data-testid="auth-resend-success"]')?.textContent).toContain(
      'Reenvio aceito.',
    );
    expect(hostEl.querySelector('[role="alert"]')).toBeNull();
  });

  // Cenário: Página aberta sem o parâmetro token.
  // Objetivo: Não chamar a API e mostrar mensagem de link inválido com formulário de reenvio.
  it('should show invalid link message without calling API when token is missing', async () => {
    // Arrange / Act
    await setup({});
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    httpMock.expectNone('https://api.example.test/api/v1/auth/activate');
    expect(hostEl.querySelector('app-auth-resend-activation-form')).not.toBeNull();
    expect(hostEl.querySelector('[role="alert"]')?.textContent).toContain('Link inválido.');
  });
});
