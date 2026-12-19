import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { I18nService } from '../../../../core/services/i18n.service';
import { TERMS_ACCEPTANCE_CONFIG } from '../../../../core/services/terms-acceptance.config';
import { AuthRegisterFormComponent } from './auth-register-form.component';

describe('AuthRegisterFormComponent', () => {
  let fixture: ComponentFixture<AuthRegisterFormComponent>;
  let component: AuthRegisterFormComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthRegisterFormComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authRegisterTitle: 'Criar nova conta',
        authRegisterSubtitle: 'Cadastre seus dados.',
        authBackToBenefits: 'Voltar',
        authRegisterLoginLabel: 'Login',
        authRegisterLoginPlaceholder: 'seu.login',
        authRegisterEmailLabel: 'E-mail',
        authRegisterEmailPlaceholder: 'voce@exemplo.com',
        authRegisterPrivacyTitle: 'Sua privacidade vem em primeiro lugar',
        authRegisterPrivacyNotice: 'Não salvamos seu e-mail no banco pela LGPD.',
        authPasswordLabel: 'Senha',
        authPasswordPlaceholder: 'Digite sua senha',
        authConfirmPasswordLabel: 'Confirmar senha',
        authConfirmPasswordPlaceholder: 'Repita sua senha',
        authShowPassword: 'Mostrar senha',
        authHidePassword: 'Ocultar senha',
        authPasswordHint: '8+ caracteres fortes.',
        authRegisterSubmit: 'Criar conta',
        authRegisterSubmitting: 'Cadastrando...',
        authHaveAccountPrompt: 'Já tem cadastro?',
        authHaveAccountCta: 'Fazer login',
        authValidationRequired: 'Campo obrigatório.',
        authValidationLoginFormat: 'Formato de login inválido.',
        authValidationEmailInvalid: 'E-mail inválido.',
        authValidationPasswordPolicy: 'Senha fraca.',
        authValidationPasswordMismatch: 'As senhas não conferem.',
        authRegisterTermsCheckboxLabel: 'Li e concordo com os Termos de Uso.',
        authValidationTermsRequired: 'Aceite obrigatório.',
        termsReadLinkLabel: 'Ler termos de uso',
        privacyReadLinkLabel: 'Ler Política de Privacidade',
        privacyReadLinkAriaLabel: 'Ler Política de Privacidade (abre em outra aba)',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(AuthRegisterFormComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    TestBed.inject(I18nService).clearSavedLanguage();
    jest.restoreAllMocks();
  });

  // Cenário: Login digitado com símbolos aceitos e recusados.
  // Objetivo: Aceitar só letras, números, ponto, sublinhado e hífen, como o backend.
  it.each([
    ['new.user', true],
    ['new_user', true],
    ['new-user', true],
    ['new@user', false],
    ['new user', false],
  ])('should validate the login format for "%s" as %s', async (value, isValid) => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const loginInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-login')!;

    loginInput.value = value;
    loginInput.dispatchEvent(new Event('input'));
    loginInput.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(loginInput.getAttribute('aria-invalid')).toBe(String(!isValid));
  });

  // Cenário: Preenchimento válido e submissão do formulário de cadastro.
  // Objetivo: Validar políticas de login/e-mail/senha/confirmação e emissão de RegisterRequest.
  it('should emit RegisterRequest when all fields satisfy validation rules', async () => {
    // Arrange
    TestBed.inject(I18nService).setLanguage('pt-BR');
    const submitSpy = jest.spyOn(component.submitted, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;

    const loginInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-login')!;
    const emailInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-email')!;
    const passInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-password')!;
    const confirmInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-confirm-password')!;
    const termsCheckbox = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="auth-register-accept-terms"]',
    )!;

    // Act
    loginInput.value = 'new.user';
    loginInput.dispatchEvent(new Event('input'));
    emailInput.value = 'new.user@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passInput.value = 'Strong@123';
    passInput.dispatchEvent(new Event('input'));
    confirmInput.value = 'Strong@123';
    confirmInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    const submitBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="auth-register-submit-btn"]',
    )!;
    expect(submitBtn.disabled).toBe(true);

    termsCheckbox.checked = true;
    termsCheckbox.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(submitBtn.disabled).toBe(false);
    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    // Assert
    expect(
      hostEl.querySelector('[data-testid="auth-register-privacy-notice"]')?.textContent,
    ).toContain('LGPD');
    expect(submitSpy).toHaveBeenCalledWith({
      login: 'new.user',
      email: 'new.user@example.com',
      password: 'Strong@123',
      confirmPassword: 'Strong@123',
      acceptTerms: true,
      termsVersion: '1.1.0',
      termsLanguage: 'pt-BR',
    });
  });

  it('should emit readTermsRequested when read terms link is clicked', () => {
    const readSpy = jest.spyOn(component.readTermsRequested, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;

    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="auth-register-read-terms-btn"]')!
      .click();

    expect(readSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Cadastro com aceite dos Termos habilitado.
  // Objetivo: Exibir o link para a Política de Privacidade, apontando para a rota de privacidade, sem alterar a caixa de aceite.
  it('should render the privacy policy link pointing to the privacy route', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    const link = hostEl.querySelector<HTMLAnchorElement>(
      '[data-testid="auth-register-read-privacy-link"]',
    )!;

    expect(link.getAttribute('href')).toBe('/privacy');
    expect(link.textContent?.trim()).toBe('Ler Política de Privacidade');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.getAttribute('aria-label')).toBe('Ler Política de Privacidade (abre em outra aba)');
  });

  // Cenário: Divergência entre senha e confirmação e clique nos links de navegação.
  // Objetivo: Bloquear envio quando as senhas não conferem e emitir switchToLogin/backRequested.
  it('should reject mismatched passwords and emit switchToLogin / backRequested', async () => {
    // Arrange
    const switchSpy = jest.spyOn(component.switchToLogin, 'emit');
    const backSpy = jest.spyOn(component.backRequested, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;

    const passInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-password')!;
    const confirmInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-confirm-password')!;

    passInput.value = 'Strong@123';
    passInput.dispatchEvent(new Event('input'));
    confirmInput.value = 'Other@123';
    confirmInput.dispatchEvent(new Event('input'));
    confirmInput.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    // Act
    const submitBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="auth-register-submit-btn"]',
    )!;
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-switch-to-login-btn"]')!.click();
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-register-back-btn"]')!.click();

    // Assert
    expect(submitBtn.disabled).toBe(true);
    expect(switchSpy).toHaveBeenCalledTimes(1);
    expect(backSpy).toHaveBeenCalledTimes(1);
  });

  it('should hide terms checkbox and allow submit when TERMS_ACCEPTANCE_CONFIG.enabled is false', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [AuthRegisterFormComponent],
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        {
          provide: TERMS_ACCEPTANCE_CONFIG,
          useValue: { enabled: false, currentVersion: '1.0.0' },
        },
      ],
    }).compileComponents();
    TestBed.inject(TranslateService).use('pt-BR');

    const disabledFixture = TestBed.createComponent(AuthRegisterFormComponent);
    const disabledComponent = disabledFixture.componentInstance;
    const submitSpy = jest.spyOn(disabledComponent.submitted, 'emit');
    await disabledFixture.whenStable();

    const hostEl = disabledFixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('[data-testid="auth-register-accept-terms"]')).toBeNull();
    expect(hostEl.querySelector('[data-testid="auth-register-read-terms-btn"]')).toBeNull();

    const loginInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-login')!;
    const emailInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-email')!;
    const passInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-password')!;
    const confirmInput = hostEl.querySelector<HTMLInputElement>('#kcm-register-confirm-password')!;

    loginInput.value = 'new.user';
    loginInput.dispatchEvent(new Event('input'));
    emailInput.value = 'new.user@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passInput.value = 'Strong@123';
    passInput.dispatchEvent(new Event('input'));
    confirmInput.value = 'Strong@123';
    confirmInput.dispatchEvent(new Event('input'));
    await disabledFixture.whenStable();

    hostEl.querySelector('form')!.dispatchEvent(new Event('submit'));
    await disabledFixture.whenStable();

    expect(submitSpy).toHaveBeenCalledWith({
      login: 'new.user',
      email: 'new.user@example.com',
      password: 'Strong@123',
      confirmPassword: 'Strong@123',
      acceptTerms: false,
    });
    disabledFixture.destroy();
  });
});
