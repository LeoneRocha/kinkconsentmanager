import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { API_BASE_URL, UiFeedbackHostService } from '../../../../core/services';
import { ResetPasswordPageComponent } from './reset-password-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('ResetPasswordPageComponent', () => {
  let fixture: ComponentFixture<ResetPasswordPageComponent>;
  let router: Router;
  let httpMock: HttpTestingController;
  let feedbackMock: jest.Mocked<Pick<UiFeedbackHostService, 'success' | 'error'>>;
  let hostEl: HTMLElement;

  async function setup(queryParams: Record<string, string>): Promise<void> {
    feedbackMock = { success: jest.fn(), error: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [ResetPasswordPageComponent],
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
        authResetPasswordTitle: 'Redefinir senha',
        authResetPasswordSuccess: 'Senha redefinida.',
        authErrorTemporaryPasswordExpired: 'Senha temporária expirada.',
        authErrorResetFailed: 'Falha ao redefinir.',
        authErrorUnexpected: 'Erro inesperado.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(ResetPasswordPageComponent);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    hostEl = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  afterEach(() => {
    httpMock.verify();
    clearBrowserStorage();
  });

  async function fill(selector: string, value: string): Promise<void> {
    const input = hostEl.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function fillPasswords(): Promise<void> {
    await fill('#kcm-reset-temporary-password', 'Temp@1234');
    await fill('#kcm-reset-new-password', 'Strong@123');
    await fill('#kcm-reset-confirm-password', 'Strong@123');
  }

  // Cenário: Página aberta com ?email= e envio com senha temporária válida.
  // Objetivo: Garantir pré-preenchimento, POST em password/reset, feedback de sucesso e redirecionamento ao /signin.
  it('should prefill email from query, reset password, and navigate to signin', async () => {
    // Arrange
    await setup({ email: 'user@example.com' });
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    expect(hostEl.querySelector<HTMLInputElement>('#kcm-reset-email')!.value).toBe(
      'user@example.com',
    );

    // Act
    await fillPasswords();
    hostEl.querySelector('app-auth-reset-password-form form')!.dispatchEvent(new Event('submit'));
    const req = httpMock.expectOne('https://api.example.test/api/v1/auth/password/reset');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'user@example.com',
      temporaryPassword: 'Temp@1234',
      newPassword: 'Strong@123',
      confirmPassword: 'Strong@123',
    });
    req.flush({
      isSuccess: true,
      statusCode: 200,
      messageKey: 'Auth.PasswordResetSuccessful',
    });
    await fixture.whenStable();

    // Assert
    expect(feedbackMock.success).toHaveBeenCalledWith('Senha redefinida.');
    expect(navigateSpy).toHaveBeenCalledWith(['/signin']);
  });

  // Cenário: Senha temporária expirada retornada pela API.
  // Objetivo: Exibir erro mapeado do messageKey, não navegar e permitir ir para forgot-password.
  it('should show expired temporary password error and allow navigating to forgot password', async () => {
    // Arrange
    await setup({});
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    // Act
    await fill('#kcm-reset-email', 'user@example.com');
    await fillPasswords();
    hostEl.querySelector('app-auth-reset-password-form form')!.dispatchEvent(new Event('submit'));
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/password/reset')
      .flush(
        { isSuccess: false, messageKey: 'Auth.TemporaryPasswordExpired' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    expect(hostEl.querySelector('[role="alert"]')?.textContent).toContain(
      'Senha temporária expirada.',
    );
    expect(feedbackMock.success).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();

    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-reset-go-forgot-btn"]')!.click();
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/forgot-password']);
  });
});
