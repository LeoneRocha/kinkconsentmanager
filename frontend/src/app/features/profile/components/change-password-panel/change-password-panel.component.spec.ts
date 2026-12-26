import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { AccountApiError, AuthUser } from '../../../../core/models';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccountApiService,
  AuthService,
  ChecklistSessionService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { ChangePasswordPanelComponent } from './change-password-panel.component';

describe('ChangePasswordPanelComponent', () => {
  let accountApi: { changePassword: jest.Mock };
  let authService: { clearSession: jest.Mock; user: ReturnType<typeof signal<AuthUser | null>> };
  let checklistSession: { clearSessionCaches: jest.Mock; eraseSignedOutData: jest.Mock };
  let feedback: { success: jest.Mock; error: jest.Mock };
  let router: { navigate: jest.Mock };

  beforeEach(async () => {
    accountApi = {
      changePassword: jest.fn(() => of(undefined)),
    };
    authService = {
      clearSession: jest.fn(),
      user: signal<AuthUser | null>({
        id: 1,
        login: 'alice',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        hasPassword: true,
        hasEmail: true,
        linkedProviders: [],
      }),
    };
    checklistSession = {
      clearSessionCaches: jest.fn(),
      eraseSignedOutData: jest.fn(),
    };
    feedback = {
      success: jest.fn(),
      error: jest.fn(),
    };
    router = {
      navigate: jest.fn(() => Promise.resolve(true)),
    };

    await TestBed.configureTestingModule({
      imports: [ChangePasswordPanelComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: AccountApiService, useValue: accountApi },
        { provide: AuthService, useValue: authService },
        { provide: ChecklistSessionService, useValue: checklistSession },
        { provide: UiFeedbackHostService, useValue: feedback },
        { provide: Router, useValue: router },
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('en-US', {
      profile: {
        account: {
          changePassword: {
            title: 'Change password',
            subtitle: 'Update password.',
            currentPasswordLabel: 'Current password',
            currentPasswordPlaceholder: 'Current',
            newPasswordLabel: 'New password',
            newPasswordPlaceholder: 'New',
            newPasswordHint: 'Hint',
            confirmPasswordLabel: 'Confirm',
            confirmPasswordPlaceholder: 'Confirm',
            showPassword: 'Show',
            hidePassword: 'Hide',
            submitButton: 'Save new password',
            submittingButton: 'Changing',
            success: 'Password changed.',
            errorFallback: 'Failed.',
            validationRequired: 'Required.',
            validationPolicy: 'Weak password.',
            validationSameAsCurrent: 'Must differ.',
            validationMismatch: 'Mismatch.',
          },
        },
      },
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should not call API when passwords mismatch and should render mismatch validation', async () => {
    // Cenário: Nova senha e confirmação divergentes.
    // Objetivo: Bloquear envio à API e exibir mensagem de divergência.
    const fixture = TestBed.createComponent(ChangePasswordPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      currentPassword: 'OldStr0ng!1',
      newPassword: 'NewStr0ng!2',
      confirmPassword: 'DiffStr0ng!3',
    });
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-testid="change-password-submit"]')
      ?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(accountApi.changePassword).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="change-password-mismatch-error"]',
      ),
    ).not.toBeNull();
  });

  it('should call AccountApiService.changePassword on valid submit, reset form, and show toast', async () => {
    const fixture = TestBed.createComponent(ChangePasswordPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      currentPassword: 'OldStr0ng!1',
      newPassword: 'NewStr0ng!2',
      confirmPassword: 'NewStr0ng!2',
    });
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-testid="change-password-submit"]')
      ?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(accountApi.changePassword).toHaveBeenCalledWith({
      currentPassword: 'OldStr0ng!1',
      newPassword: 'NewStr0ng!2',
      confirmPassword: 'NewStr0ng!2',
    });
    expect(feedback.success).toHaveBeenCalledWith('Password changed.');
    expect(checklistSession.clearSessionCaches).toHaveBeenCalledTimes(1);
    expect(authService.clearSession).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith([...APP_ROUTE_COMMANDS.signin], {
      replaceUrl: true,
    });
    expect(component['form'].controls.currentPassword.value).toBe('');
    expect(component['form'].controls.newPassword.value).toBe('');
  });

  it('should display server error message when changePassword fails', async () => {
    accountApi.changePassword.mockReturnValue(
      throwError(
        () =>
          new AccountApiError(
            'Current password is incorrect.',
            'Account.CurrentPasswordInvalid',
            401,
          ),
      ),
    );

    const fixture = TestBed.createComponent(ChangePasswordPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      currentPassword: 'WrongStr0ng!1',
      newPassword: 'NewStr0ng!2',
      confirmPassword: 'NewStr0ng!2',
    });
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-testid="change-password-submit"]')
      ?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(feedback.error).toHaveBeenCalledWith('Current password is incorrect.');
    const alertEl = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="change-password-server-error"]',
    );
    expect(alertEl?.textContent).toContain('Current password is incorrect.');
  });

  // Cenário: a tela é destruída antes de o servidor confirmar a troca de senha.
  // Objetivo: a sessão e os caches são encerrados mesmo assim, sem forçar navegação.
  it('should end the session when the server confirms after the panel is destroyed', async () => {
    // Arrange
    const response = new Subject<void>();
    accountApi.changePassword.mockReturnValue(response);
    const fixture = TestBed.createComponent(ChangePasswordPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance['form'].patchValue({
      currentPassword: 'OldStr0ng!1',
      newPassword: 'NewStr0ng!2',
      confirmPassword: 'NewStr0ng!2',
    });
    fixture.componentInstance['onSubmit']();
    fixture.destroy();

    // Act
    response.next();

    // Assert
    expect(checklistSession.clearSessionCaches).toHaveBeenCalledTimes(1);
    expect(authService.clearSession).toHaveBeenCalledTimes(1);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  // Cenário: outra conta entra antes de o servidor confirmar a troca de senha.
  // Objetivo: a sessão e os caches dela ficam, e ninguém é levado à entrada.
  it('should leave another account alone when it signs in before the confirmation', async () => {
    // Arrange
    const response = new Subject<void>();
    accountApi.changePassword.mockReturnValue(response);
    const fixture = TestBed.createComponent(ChangePasswordPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance['form'].patchValue({
      currentPassword: 'OldStr0ng!1',
      newPassword: 'NewStr0ng!2',
      confirmPassword: 'NewStr0ng!2',
    });
    fixture.componentInstance['onSubmit']();
    authService.user.update((current) => current && { ...current, id: 2 });

    // Act
    response.next();

    // Assert
    expect(checklistSession.clearSessionCaches).not.toHaveBeenCalled();
    expect(authService.clearSession).not.toHaveBeenCalled();
    expect(checklistSession.eraseSignedOutData).toHaveBeenCalledWith(1);
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
