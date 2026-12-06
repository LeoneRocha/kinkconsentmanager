import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AccountApiError } from '../../../../core/models';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccountApiService,
  AuthService,
  ChecklistAutosaveService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { DeleteAccountPanelComponent } from './delete-account-panel.component';

describe('DeleteAccountPanelComponent', () => {
  let accountApi: { deleteAccount: jest.Mock };
  let authService: { clearSession: jest.Mock };
  let checklistAutosave: { handleLogoutCleanup: jest.Mock; clearLocalOnly: jest.Mock };
  let profileState: { clearCache: jest.Mock };
  let feedback: { success: jest.Mock; error: jest.Mock };
  let router: { navigate: jest.Mock };

  beforeEach(async () => {
    accountApi = {
      deleteAccount: jest.fn(() => of(undefined)),
    };
    authService = {
      clearSession: jest.fn(),
    };
    checklistAutosave = {
      handleLogoutCleanup: jest.fn(),
      clearLocalOnly: jest.fn(() => Promise.resolve()),
    };
    profileState = {
      clearCache: jest.fn(),
    };
    feedback = {
      success: jest.fn(),
      error: jest.fn(),
    };
    router = {
      navigate: jest.fn(() => Promise.resolve(true)),
    };

    await TestBed.configureTestingModule({
      imports: [DeleteAccountPanelComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: AccountApiService, useValue: accountApi },
        { provide: AuthService, useValue: authService },
        { provide: ChecklistAutosaveService, useValue: checklistAutosave },
        { provide: UserProfileStateService, useValue: profileState },
        { provide: UiFeedbackHostService, useValue: feedback },
        { provide: Router, useValue: router },
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('en-US', {
      profile: {
        account: {
          changePassword: { showPassword: 'Show', hidePassword: 'Hide' },
          delete: {
            title: 'Danger zone',
            description: 'Delete everything.',
            openButton: 'Delete account',
            modalTitle: 'This action is irreversible',
            irreversibleWarning: 'Cannot be undone.',
            confirmQuestion: 'Do you really want to delete your account?',
            whatWillBeRemovedTitle: 'Removed:',
            removeAccountItem: 'Account',
            removeProfileItem: 'Profile',
            removeChecklistsItem: 'Checklists',
            removeSharesItem: 'Shares',
            removeSessionsItem: 'Sessions',
            currentPasswordLabel: 'Current password',
            currentPasswordPlaceholder: 'Password',
            typeDeleteLabel: 'Type DELETE',
            typeDeletePlaceholder: 'DELETE',
            typeDeleteHint: 'Uppercase DELETE',
            understandPermanent: 'I understand.',
            cancel: 'Cancel',
            confirm: 'Delete permanently',
            confirming: 'Deleting',
            success: 'Account deleted.',
            errorFallback: 'Delete failed.',
          },
        },
      },
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should open modal, close on Cancel without calling API, and keep confirm gated', async () => {
    // Cenário: Abertura do modal de consentimento e cancelamento explícito (CA-05/CA-06).
    // Objetivo: Garantir que Cancelar não chama API e botão destrutivo inicia desabilitado.
    const fixture = TestBed.createComponent(DeleteAccountPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[data-testid="delete-account-open-btn"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="delete-account-modal"]')).not.toBeNull();
    const confirmBtn = el.querySelector<HTMLButtonElement>(
      '[data-testid="delete-account-confirm-btn"]',
    );
    expect(confirmBtn?.disabled).toBe(true);

    el.querySelector<HTMLButtonElement>('[data-testid="delete-account-cancel-btn"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="delete-account-modal"]')).toBeNull();
    expect(accountApi.deleteAccount).not.toHaveBeenCalled();
  });

  it('should keep confirm disabled until password, literal DELETE, and checkbox are all set', async () => {
    const fixture = TestBed.createComponent(DeleteAccountPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[data-testid="delete-account-open-btn"]')?.click();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      currentPassword: 'Str0ng!Password1',
      confirmation: 'delete',
      understandPermanent: true,
    });
    fixture.detectChanges();

    const confirmBtn = el.querySelector<HTMLButtonElement>(
      '[data-testid="delete-account-confirm-btn"]',
    );
    expect(confirmBtn?.disabled).toBe(true);

    component['form'].patchValue({ confirmation: 'DELETE' });
    fixture.detectChanges();
    expect(confirmBtn?.disabled).toBe(false);
  });

  it('should call deleteAccount, clear storage/session, and navigate to landing on confirm (CA-07)', async () => {
    const fixture = TestBed.createComponent(DeleteAccountPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[data-testid="delete-account-open-btn"]')?.click();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      currentPassword: 'Str0ng!Password1',
      confirmation: 'DELETE',
      understandPermanent: true,
    });
    fixture.detectChanges();

    el.querySelector<HTMLButtonElement>('[data-testid="delete-account-confirm-btn"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(accountApi.deleteAccount).toHaveBeenCalledWith({
      currentPassword: 'Str0ng!Password1',
      confirmation: 'DELETE',
    });
    expect(checklistAutosave.handleLogoutCleanup).toHaveBeenCalled();
    expect(profileState.clearCache).toHaveBeenCalled();
    expect(checklistAutosave.clearLocalOnly).toHaveBeenCalled();
    expect(authService.clearSession).toHaveBeenCalled();
    expect(feedback.success).toHaveBeenCalledWith('Account deleted.');
    expect(router.navigate).toHaveBeenCalledWith([...APP_ROUTE_COMMANDS.landing], {
      replaceUrl: true,
    });
  });

  it('should show error, clear password, and keep modal open when deleteAccount fails', async () => {
    accountApi.deleteAccount.mockReturnValue(
      throwError(
        () =>
          new AccountApiError(
            'Current password is incorrect.',
            'Account.CurrentPasswordInvalid',
            401,
          ),
      ),
    );

    const fixture = TestBed.createComponent(DeleteAccountPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[data-testid="delete-account-open-btn"]')?.click();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      currentPassword: 'Wrong!Password1',
      confirmation: 'DELETE',
      understandPermanent: true,
    });
    fixture.detectChanges();

    el.querySelector<HTMLButtonElement>('[data-testid="delete-account-confirm-btn"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(authService.clearSession).not.toHaveBeenCalled();
    expect(feedback.error).toHaveBeenCalledWith('Current password is incorrect.');
    expect(el.querySelector('[data-testid="delete-account-modal"]')).not.toBeNull();
    expect(component['form'].controls.currentPassword.value).toBe('');
  });
});
