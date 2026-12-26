import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { API_BASE_URL, UiFeedbackHostService } from '../../../../core/services';
import { environment } from '../../../../../environments/environment';
import { ForgotPasswordPageComponent } from './forgot-password-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('ForgotPasswordPageComponent', () => {
  let fixture: ComponentFixture<ForgotPasswordPageComponent>;
  let router: Router;
  let httpMock: HttpTestingController;
  let feedbackMock: jest.Mocked<Pick<UiFeedbackHostService, 'success' | 'error'>>;
  let hostEl: HTMLElement;

  beforeEach(async () => {
    feedbackMock = { success: jest.fn(), error: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [ForgotPasswordPageComponent],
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
        authForgotPasswordTitle: 'Recuperar senha',
        authForgotPasswordSuccess: 'Solicitação aceita.',
        authForgotPasswordWait: 'Aguarde {{seconds}}s antes de solicitar novamente.',
        authErrorForgotFailed: 'Falha ao solicitar.',
        authErrorUnexpected: 'Erro inesperado.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(ForgotPasswordPageComponent);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    hostEl = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    clearBrowserStorage();
  });

  async function submitEmail(email: string): Promise<void> {
    const input = hostEl.querySelector<HTMLInputElement>('#kcm-forgot-email')!;
    input.value = email;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    hostEl.querySelector('app-auth-forgot-password-form form')!.dispatchEvent(new Event('submit'));
  }

  // Cenário: Usuário informa o e-mail e a API aceita a solicitação de recuperação.
  // Objetivo: Garantir POST em password/forgot, feedback genérico de sucesso, countdown do environment e navegação para reset.
  it('should request recovery, show generic success, countdown, and navigate to reset with email query', async () => {
    // Arrange
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    // Act
    await submitEmail('user@example.com');
    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/password/forgot');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'user@example.com' });
    req.flush({
      isSuccess: true,
      statusCode: 200,
      messageKey: 'Auth.PasswordRecoveryAccepted',
    });
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert — sucesso + timer inicial do environment e botão bloqueado
    const expectedCooldown = String(environment.authWait.passwordRecoveryCooldownSeconds);
    expect(feedbackMock.success).toHaveBeenCalledWith('Solicitação aceita.');
    expect(hostEl.querySelector('[data-testid="auth-forgot-success"]')?.textContent).toContain(
      'Solicitação aceita.',
    );
    expect(hostEl.querySelector('[data-testid="auth-forgot-cooldown"]')?.textContent).toContain(
      expectedCooldown,
    );
    expect(
      hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-forgot-submit-btn"]')?.disabled,
    ).toBe(true);

    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="auth-forgot-have-temporary-btn"]')!
      .click();
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/reset-password'], {
      queryParams: { email: 'user@example.com' },
    });
  });

  // Cenário: API retorna erro de validação na solicitação de recuperação.
  // Objetivo: Exibir a mensagem de erro no formulário sem mostrar sucesso.
  it('should render API error and no success message when request fails', async () => {
    // Act
    await submitEmail('user@example.com');
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/password/forgot')
      .flush({ message: 'Falha ao solicitar.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    expect(hostEl.querySelector('[role="alert"]')?.textContent).toContain('Falha ao solicitar.');
    expect(hostEl.querySelector('[data-testid="auth-forgot-success"]')).toBeNull();
    expect(feedbackMock.success).not.toHaveBeenCalled();
  });

  // Cenário: Cliques em login e voltar na página de recuperação.
  // Objetivo: Garantir navegação para /signin e /dashboard.
  it('should navigate to signin and dashboard from shortcuts', () => {
    // Arrange
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    // Act
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-forgot-signin-btn"]')!.click();
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-forgot-back-btn"]')!.click();

    // Assert
    expect(navigateSpy).toHaveBeenCalledWith(['/signin']);
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  // Cenário: GA-F2 — contas criadas via provedor externo não têm e-mail nem senha.
  // Objetivo: Exibir o aviso de que a recuperação não se aplica a essas contas.
  it('should explain that external-provider accounts cannot recover a password', () => {
    expect(hostEl.querySelector('[data-testid="forgot-external-note"]')).not.toBeNull();
  });
});
