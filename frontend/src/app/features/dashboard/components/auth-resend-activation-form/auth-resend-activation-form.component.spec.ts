import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthResendActivationFormComponent } from './auth-resend-activation-form.component';

describe('AuthResendActivationFormComponent', () => {
  let fixture: ComponentFixture<AuthResendActivationFormComponent>;
  let component: AuthResendActivationFormComponent;
  let hostEl: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthResendActivationFormComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authResendActivationTitle: 'Reenviar link de ativação',
        authResendActivationSubtitle: 'Informe o e-mail.',
        authResendActivationSubmit: 'Reenviar link de ativação',
        authResendActivationSubmitting: 'Reenviando...',
        authAccessEmailLabel: 'E-mail de acesso',
        authAccessEmailPlaceholder: 'voce@exemplo.com',
        authBackToSignIn: 'Voltar ao login',
        authValidationRequired: 'Campo obrigatório.',
        authValidationEmailInvalid: 'Informe um e-mail válido.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(AuthResendActivationFormComponent);
    component = fixture.componentInstance;
    hostEl = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Preenchimento de e-mail inválido e depois válido no formulário de reenvio.
  // Objetivo: Garantir validação, botão desabilitado e emissão de payload com e-mail normalizado.
  it('should validate email and emit submitted payload with trimmed email', async () => {
    // Arrange
    const submitSpy = jest.spyOn(component.submitted, 'emit');
    const emailInput = hostEl.querySelector<HTMLInputElement>('#kcm-resend-email')!;
    const submitBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="auth-resend-submit-btn"]',
    )!;

    // Act — inválido
    emailInput.value = 'invalid';
    emailInput.dispatchEvent(new Event('input'));
    emailInput.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    // Assert — inválido
    expect(submitBtn.disabled).toBe(true);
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

  // Cenário: Painel de reenvio com e-mail inicial, mensagens externas e retorno ao login.
  // Objetivo: Garantir pré-preenchimento, renderização de info/erro/sucesso e emissão de goToSignIn.
  it('should prefill email, render feedback messages, and emit goToSignIn', async () => {
    // Arrange
    fixture.componentRef.setInput('initialEmail', 'pending@example.com');
    fixture.componentRef.setInput('infoMessage', 'Conta pendente.');
    fixture.componentRef.setInput('errorMessage', 'Falha ao reenviar.');
    fixture.componentRef.setInput('successMessage', 'Reenvio aceito.');
    await fixture.whenStable();
    const signInSpy = jest.spyOn(component.goToSignIn, 'emit');

    // Act
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-resend-signin-btn"]')!.click();

    // Assert
    expect(hostEl.querySelector<HTMLInputElement>('#kcm-resend-email')!.value).toBe(
      'pending@example.com',
    );
    expect(hostEl.querySelector('[data-testid="auth-resend-info"]')?.textContent).toContain(
      'Conta pendente.',
    );
    expect(hostEl.querySelector('[role="alert"]')?.textContent).toContain('Falha ao reenviar.');
    expect(hostEl.querySelector('[data-testid="auth-resend-success"]')?.textContent).toContain(
      'Reenvio aceito.',
    );
    expect(signInSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Submissão durante carregamento.
  // Objetivo: Impedir emissão duplicada e exibir título de acessibilidade de "reenviando".
  it('should not emit while loading', async () => {
    // Arrange
    fixture.componentRef.setInput('isLoading', true);
    fixture.componentRef.setInput('initialEmail', 'user@example.com');
    await fixture.whenStable();
    const submitSpy = jest.spyOn(component.submitted, 'emit');

    // Act
    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));

    // Assert
    const submitBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="auth-resend-submit-btn"]',
    )!;
    expect(submitSpy).not.toHaveBeenCalled();
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.getAttribute('title')).toBe('Reenviando...');
  });
});
