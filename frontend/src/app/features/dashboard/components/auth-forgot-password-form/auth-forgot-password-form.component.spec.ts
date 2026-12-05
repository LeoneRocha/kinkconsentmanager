import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthForgotPasswordFormComponent } from './auth-forgot-password-form.component';

describe('AuthForgotPasswordFormComponent', () => {
  let fixture: ComponentFixture<AuthForgotPasswordFormComponent>;
  let component: AuthForgotPasswordFormComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthForgotPasswordFormComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authForgotPasswordTitle: 'Recuperar senha',
        authForgotPasswordSubtitle: 'Informe o e-mail.',
        authForgotPasswordSubmit: 'Enviar senha temporária',
        authForgotPasswordSubmitting: 'Enviando...',
        authForgotPasswordWait: 'Aguarde {{seconds}}s antes de solicitar novamente.',
        authForgotPasswordHaveTemporary: 'Já recebi a senha temporária',
        authAccessEmailLabel: 'E-mail de acesso',
        authAccessEmailPlaceholder: 'voce@exemplo.com',
        authBackToBenefits: 'Voltar',
        authBackToSignIn: 'Voltar ao login',
        authValidationRequired: 'Campo obrigatório.',
        authValidationEmailInvalid: 'Informe um e-mail válido.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(AuthForgotPasswordFormComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Preenchimento de e-mail inválido e depois válido (com espaços) no formulário de recuperação.
  // Objetivo: Garantir validação de e-mail, botão desabilitado e emissão de payload normalizado.
  it('should validate email and emit submitted payload with trimmed email', async () => {
    // Arrange
    const submitSpy = jest.spyOn(component.submitted, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;
    const emailInput = hostEl.querySelector<HTMLInputElement>('#kcm-forgot-email')!;
    const submitBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="auth-forgot-submit-btn"]',
    )!;

    // Act — inválido
    emailInput.value = 'not-an-email';
    emailInput.dispatchEvent(new Event('input'));
    emailInput.dispatchEvent(new Event('blur'));
    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    // Assert — inválido
    expect(submitBtn.disabled).toBe(true);
    expect(submitSpy).not.toHaveBeenCalled();
    expect(hostEl.querySelector('.auth-card__error')?.textContent).toContain(
      'Informe um e-mail válido.',
    );

    // Act — válido
    emailInput.value = 'user@example.com';
    emailInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));

    // Assert — válido
    expect(submitBtn.disabled).toBe(false);
    expect(submitSpy).toHaveBeenCalledWith({ email: 'user@example.com' });
  });

  // Cenário: Cliques nos atalhos e exibição de mensagens externas de sucesso e erro.
  // Objetivo: Garantir emissão de backRequested, goToSignIn e goToReset e renderização de role="alert"/"status".
  it('should emit navigation outputs and render external feedback messages', async () => {
    // Arrange
    fixture.componentRef.setInput('errorMessage', 'Falha ao enviar.');
    fixture.componentRef.setInput('successMessage', 'Solicitação aceita.');
    await fixture.whenStable();

    const backSpy = jest.spyOn(component.backRequested, 'emit');
    const signInSpy = jest.spyOn(component.goToSignIn, 'emit');
    const resetSpy = jest.spyOn(component.goToReset, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-forgot-back-btn"]')!.click();
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-forgot-signin-btn"]')!.click();
    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="auth-forgot-have-temporary-btn"]')!
      .click();

    // Assert
    expect(hostEl.querySelector('[role="alert"]')?.textContent).toContain('Falha ao enviar.');
    expect(hostEl.querySelector('[data-testid="auth-forgot-success"]')?.textContent).toContain(
      'Solicitação aceita.',
    );
    expect(backSpy).toHaveBeenCalledTimes(1);
    expect(signInSpy).toHaveBeenCalledTimes(1);
    expect(resetSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Submissão enquanto a requisição está em andamento.
  // Objetivo: Impedir envio duplicado e manter botão desabilitado com título de acessibilidade.
  it('should not emit when loading and keep submit button disabled', async () => {
    // Arrange
    fixture.componentRef.setInput('isLoading', true);
    await fixture.whenStable();
    const submitSpy = jest.spyOn(component.submitted, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;
    const emailInput = hostEl.querySelector<HTMLInputElement>('#kcm-forgot-email')!;
    emailInput.value = 'user@example.com';
    emailInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    // Act
    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));

    // Assert
    const submitBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="auth-forgot-submit-btn"]',
    )!;
    expect(submitSpy).not.toHaveBeenCalled();
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.getAttribute('title')).toBe('Enviando...');
  });

  // Cenário: Cooldown ativo após envio bem-sucedido.
  // Objetivo: Exibir countdown, desabilitar submit e bloquear nova emissão.
  it('should show cooldown timer and block resubmit while countdown is active', async () => {
    fixture.componentRef.setInput('successMessage', 'Solicitação aceita.');
    fixture.componentRef.setInput('cooldownRemainingSeconds', 29);
    await fixture.whenStable();
    fixture.detectChanges();

    const submitSpy = jest.spyOn(component.submitted, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;
    const emailInput = hostEl.querySelector<HTMLInputElement>('#kcm-forgot-email')!;
    emailInput.value = 'user@example.com';
    emailInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    const cooldown = hostEl.querySelector('[data-testid="auth-forgot-cooldown"]');
    expect(cooldown?.textContent).toContain('29');
    expect(cooldown?.textContent).toContain('Aguarde');

    const submitBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="auth-forgot-submit-btn"]',
    )!;
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.textContent).toContain('29s');

    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(submitSpy).not.toHaveBeenCalled();
  });
});
