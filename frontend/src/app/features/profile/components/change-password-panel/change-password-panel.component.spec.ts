import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AccountApiError } from '../../../../core/models';
import { AccountApiService, UiFeedbackHostService } from '../../../../core/services';
import { ChangePasswordPanelComponent } from './change-password-panel.component';

describe('ChangePasswordPanelComponent', () => {
  let accountApi: { changePassword: jest.Mock };
  let feedback: { success: jest.Mock; error: jest.Mock };

  beforeEach(async () => {
    accountApi = {
      changePassword: jest.fn(() => of(undefined)),
    };
    feedback = {
      success: jest.fn(),
      error: jest.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ChangePasswordPanelComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: AccountApiService, useValue: accountApi },
        { provide: UiFeedbackHostService, useValue: feedback },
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
});
