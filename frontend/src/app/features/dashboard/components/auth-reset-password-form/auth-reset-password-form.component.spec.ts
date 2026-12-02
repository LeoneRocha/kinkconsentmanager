import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthResetPasswordFormComponent } from './auth-reset-password-form.component';

describe('AuthResetPasswordFormComponent', () => {
  let fixture: ComponentFixture<AuthResetPasswordFormComponent>;
  let component: AuthResetPasswordFormComponent;
  let hostEl: HTMLElement;

  async function fill(selector: string, value: string): Promise<void> {
    const input = hostEl.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthResetPasswordFormComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authResetPasswordTitle: 'Redefinir senha',
        authResetPasswordSubtitle: 'Informe os dados.',
        authResetPasswordSubmit: 'Redefinir senha',
        authResetPasswordSubmitting: 'Redefinindo...',
        authResetPasswordRequestNew: 'Solicitar nova senha temporária',
        authAccessEmailLabel: 'E-mail de acesso',
        authTemporaryPasswordLabel: 'Senha temporária',
        authNewPasswordLabel: 'Nova senha',
        authConfirmPasswordLabel: 'Confirmar senha',
        authShowPassword: 'Mostrar senha',
        authHidePassword: 'Ocultar senha',
        authBackToSignIn: 'Voltar ao login',
        authPasswordHint: 'Dica de senha.',
        authValidationRequired: 'Campo obrigatório.',
        authValidationPasswordPolicy: 'Política de senha.',
        authValidationPasswordMismatch: 'As senhas não conferem.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(AuthResetPasswordFormComponent);
    component = fixture.componentInstance;
    hostEl = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Preenchimento válido com senha temporária, nova senha e confirmação.
  // Objetivo: Garantir emissão de payload normalizado e alternância de visibilidade das senhas.
  it('should emit submitted payload when form is valid and toggle password visibility', async () => {
    // Arrange
    const submitSpy = jest.spyOn(component.submitted, 'emit');
    const temporaryInput = hostEl.querySelector<HTMLInputElement>('#kcm-reset-temporary-password')!;
    expect(temporaryInput.type).toBe('password');
    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="auth-reset-toggle-temporary-btn"]')!
      .click();
    await fixture.whenStable();
    expect(temporaryInput.type).toBe('text');

    // Act
    await fill('#kcm-reset-email', 'user@example.com');
    await fill('#kcm-reset-temporary-password', 'Temp@1234');
    await fill('#kcm-reset-new-password', 'Strong@123');
    await fill('#kcm-reset-confirm-password', 'Strong@123');
    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));

    // Assert
    expect(submitSpy).toHaveBeenCalledWith({
      email: 'user@example.com',
      temporaryPassword: 'Temp@1234',
      newPassword: 'Strong@123',
      confirmPassword: 'Strong@123',
    });
  });

  // Cenário: Nova senha fora da política e confirmação divergente.
  // Objetivo: Garantir mensagens de validação e bloqueio da emissão de submitted.
  it('should block submission and show policy and mismatch errors', async () => {
    // Arrange
    const submitSpy = jest.spyOn(component.submitted, 'emit');
    await fill('#kcm-reset-email', 'user@example.com');
    await fill('#kcm-reset-temporary-password', 'Temp@1234');

    // Act
    await fill('#kcm-reset-new-password', 'weak');
    await fill('#kcm-reset-confirm-password', 'other');
    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    // Assert
    const errors = Array.from(hostEl.querySelectorAll('.auth-card__error')).map(
      (el) => el.textContent?.trim() ?? '',
    );
    expect(errors).toContain('Política de senha.');
    expect(errors).toContain('As senhas não conferem.');
    expect(
      hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-reset-submit-btn"]')!.disabled,
    ).toBe(true);
    expect(submitSpy).not.toHaveBeenCalled();
  });

  // Cenário: Pré-preenchimento de e-mail via input e cliques nos atalhos, com erro externo.
  // Objetivo: Garantir valor inicial, emissão de goToForgot/goToSignIn e renderização de role="alert".
  it('should prefill email, emit navigation outputs, and render API error', async () => {
    // Arrange
    fixture.componentRef.setInput('initialEmail', 'prefill@example.com');
    fixture.componentRef.setInput('errorMessage', 'Senha temporária expirada.');
    await fixture.whenStable();
    const forgotSpy = jest.spyOn(component.goToForgot, 'emit');
    const signInSpy = jest.spyOn(component.goToSignIn, 'emit');

    // Act
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-reset-go-forgot-btn"]')!.click();
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-reset-signin-btn"]')!.click();

    // Assert
    expect(hostEl.querySelector<HTMLInputElement>('#kcm-reset-email')!.value).toBe(
      'prefill@example.com',
    );
    expect(hostEl.querySelector('[role="alert"]')?.textContent).toContain(
      'Senha temporária expirada.',
    );
    expect(forgotSpy).toHaveBeenCalledTimes(1);
    expect(signInSpy).toHaveBeenCalledTimes(1);
  });
});
