import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { EXTERNAL_IDENTITY_CLIENTS } from '../../../../core/external-identity';
import { FakeExternalIdentityClient } from '../../../../core/external-identity/fake-external-identity-client.mock';
import { AccountApiError, AuthUser } from '../../../../core/models';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../../../../core/repositories';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccountApiService,
  AuthService,
  ChecklistSessionService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { ScopedStorageMaintenanceService } from '../../../../core/storage/scoped-storage-maintenance.service';
import { StorageScopeService } from '../../../../core/storage/storage-scope.service';
import { DeleteAccountPanelComponent } from './delete-account-panel.component';

describe('DeleteAccountPanelComponent', () => {
  let accountApi: { deleteAccount: jest.Mock };
  let authService: { clearSession: jest.Mock; user: ReturnType<typeof signal<AuthUser | null>> };
  let googleClient: FakeExternalIdentityClient;
  let microsoftClient: FakeExternalIdentityClient;
  let checklistSession: { clearSessionCaches: jest.Mock; purgeAccountStorage: jest.Mock };
  let feedback: { success: jest.Mock; error: jest.Mock };
  let router: { navigate: jest.Mock };

  beforeEach(async () => {
    accountApi = {
      deleteAccount: jest.fn(() => of(undefined)),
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
    googleClient = new FakeExternalIdentityClient('Google');
    microsoftClient = new FakeExternalIdentityClient('Microsoft', false);
    checklistSession = {
      clearSessionCaches: jest.fn(),
      purgeAccountStorage: jest.fn(),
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
        { provide: ChecklistSessionService, useValue: checklistSession },
        { provide: UiFeedbackHostService, useValue: feedback },
        { provide: Router, useValue: router },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: googleClient, multi: true },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: microsoftClient, multi: true },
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
    TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).clearChecklistChrome();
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
    // Cenário: Usuário com preferência do checklist salva confirma a exclusão da conta (CA-07).
    // Objetivo: Garantir a chamada à API, a limpeza das preferências da conta (as do visitante ficam) e da sessão e o
    // retorno à landing.
    // Arrange
    const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
    const scope = TestBed.inject(StorageScopeService);
    preferences.saveEditionChoice(ChecklistVersionType.Complete);
    scope.activate(1);
    checklistSession.purgeAccountStorage.mockImplementation((id: number) =>
      TestBed.inject(ScopedStorageMaintenanceService).purgeUserScope(id),
    );
    preferences.saveChecklistChrome({
      viewSectionExpanded: false,
      progressExpanded: false,
      legendExpanded: false,
    });
    preferences.saveEditionChoice(ChecklistVersionType.Minimal);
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

    // A sessão perde o usuário no encerramento: o id precisa ter sido lido antes da chamada.
    authService.clearSession.mockImplementation(() => authService.user.set(null));

    // Act
    el.querySelector<HTMLButtonElement>('[data-testid="delete-account-confirm-btn"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert
    expect(checklistSession.purgeAccountStorage).toHaveBeenCalledWith(1);
    expect(accountApi.deleteAccount).toHaveBeenCalledWith({
      currentPassword: 'Str0ng!Password1',
      confirmation: 'DELETE',
    });
    expect(checklistSession.clearSessionCaches).toHaveBeenCalledTimes(1);
    expect(preferences.getChecklistChrome()).toBeNull();
    expect(preferences.getEditionChoice()).toBeNull();
    scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
    expect(preferences.getEditionChoice()).toBe(ChecklistVersionType.Complete);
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
    expect(checklistSession.purgeAccountStorage).not.toHaveBeenCalled();
    expect(feedback.error).toHaveBeenCalledWith('Current password is incorrect.');
    expect(el.querySelector('[data-testid="delete-account-modal"]')).not.toBeNull();
    expect(component['form'].controls.currentPassword.value).toBe('');
  });

  describe('external-only account (no password)', () => {
    beforeEach(() => {
      authService.user.set({
        id: 2,
        login: 'user_abcd1234',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        hasPassword: false,
        hasEmail: false,
        linkedProviders: ['Google'],
      });
    });

    async function openModal() {
      const fixture = TestBed.createComponent(DeleteAccountPanelComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      el.querySelector<HTMLButtonElement>('[data-testid="delete-account-open-btn"]')?.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      return { fixture, el };
    }

    it('should replace the password field by provider re-auth and require a fresh id_token', async () => {
      // Cenário: conta criada via Google (sem senha) abre a exclusão.
      // Objetivo: GA-F3 — campo de senha oculto; confirmação só após reautenticação no provedor.
      const { fixture, el } = await openModal();
      const component = fixture.componentInstance;

      expect(el.querySelector('#kcm-delete-current-password')).toBeNull();
      expect(el.querySelector('[data-testid="delete-account-reauth"]')).not.toBeNull();
      expect(googleClient.renders.at(-1)?.options.mode).toBe('reauth');

      component['form'].patchValue({ confirmation: 'DELETE', understandPermanent: true });
      fixture.detectChanges();
      const confirmBtn = el.querySelector<HTMLButtonElement>(
        '[data-testid="delete-account-confirm-btn"]',
      );
      expect(confirmBtn?.disabled).toBe(true);

      googleClient.emitIdToken('fresh-id-token');
      fixture.detectChanges();
      expect(el.querySelector('[data-testid="delete-account-reauth-done"]')).not.toBeNull();
      expect(confirmBtn?.disabled).toBe(false);

      confirmBtn?.click();
      await fixture.whenStable();

      expect(accountApi.deleteAccount).toHaveBeenCalledWith({
        confirmation: 'DELETE',
        externalProvider: 'Google',
        externalIdToken: 'fresh-id-token',
      });
      expect(authService.clearSession).toHaveBeenCalled();
    });

    it('should discard the token and show the error when re-auth is rejected (expired/mismatch)', async () => {
      accountApi.deleteAccount.mockReturnValue(
        throwError(
          () => new AccountApiError('Confirmation expired.', 'Auth.ExternalReauthExpired', 401),
        ),
      );
      const { fixture, el } = await openModal();
      const component = fixture.componentInstance;
      component['form'].patchValue({ confirmation: 'DELETE', understandPermanent: true });
      googleClient.emitIdToken('stale-token');
      fixture.detectChanges();

      el.querySelector<HTMLButtonElement>('[data-testid="delete-account-confirm-btn"]')?.click();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(feedback.error).toHaveBeenCalledWith('Confirmation expired.');
      expect(component['reauthToken']()).toBeNull();
      expect(authService.clearSession).not.toHaveBeenCalled();
    });

    it('should explain when the linked provider is not available in this environment', async () => {
      googleClient.setEnabled(false);
      const { el } = await openModal();

      expect(el.querySelector('[data-testid="delete-account-reauth-unavailable"]')).not.toBeNull();
    });

    it('should pick an enabled linked provider when the first linked provider is unavailable', async () => {
      authService.user.set({
        id: 3,
        login: 'user_multi',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        hasPassword: false,
        hasEmail: false,
        linkedProviders: ['Microsoft', 'Google'],
      });
      const { el } = await openModal();

      expect(el.querySelector('[data-testid="delete-account-reauth"]')).not.toBeNull();
      expect(googleClient.renders.at(-1)?.options.mode).toBe('reauth');
    });

    it('Reauth_WhenOnlyMicrosoftLinkedAndMsalEnabled_ShouldReauthenticateWithMicrosoft', async () => {
      // Cenário: conta sem senha vinculada só à Microsoft, MSAL ligado. Objetivo: reauth via Microsoft e exclusão com o id_token novo.
      microsoftClient.setEnabled(true);
      authService.user.set({
        id: 4,
        login: 'user_ms',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        hasPassword: false,
        hasEmail: false,
        linkedProviders: ['Microsoft'],
      });
      const { fixture, el } = await openModal();
      fixture.componentInstance['form'].patchValue({
        confirmation: 'DELETE',
        understandPermanent: true,
      });

      expect(microsoftClient.renders.at(-1)?.options.mode).toBe('reauth');
      microsoftClient.emitIdToken('ms-fresh-token');
      fixture.detectChanges();
      el.querySelector<HTMLButtonElement>('[data-testid="delete-account-confirm-btn"]')?.click();
      await fixture.whenStable();

      expect(accountApi.deleteAccount).toHaveBeenCalledWith({
        confirmation: 'DELETE',
        externalProvider: 'Microsoft',
        externalIdToken: 'ms-fresh-token',
      });
    });

    it('Reauth_WhenOnlyMicrosoftLinkedAndMsalDisabled_ShouldExplainUnavailableAndNotRenderButton', async () => {
      // Cenário: Microsoft habilitado, mas sem MSAL (não emite id_token novo). Objetivo: aviso de indisponibilidade, sem botão.
      microsoftClient.setEnabled(true);
      microsoftClient.freshTokenSupported = false;
      authService.user.set({
        id: 4,
        login: 'user_ms',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        hasPassword: false,
        hasEmail: false,
        linkedProviders: ['Microsoft'],
      });
      const { el } = await openModal();

      expect(el.querySelector('[data-testid="delete-account-reauth-unavailable"]')).not.toBeNull();
      expect(microsoftClient.renders).toHaveLength(0);
    });
  });

  // Cenário: a tela é destruída antes de o servidor confirmar a exclusão.
  // Objetivo: a limpeza e o apagamento rodam mesmo assim, sem forçar navegação.
  it('should purge the account when the server confirms after the panel is destroyed', async () => {
    // Arrange
    const response = new Subject<void>();
    accountApi.deleteAccount.mockReturnValue(response);
    const fixture = TestBed.createComponent(DeleteAccountPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance['form'].patchValue({
      currentPassword: 'Str0ng!Password1',
      confirmation: 'DELETE',
      understandPermanent: true,
    });
    fixture.componentInstance['onConfirmDelete']();
    fixture.destroy();

    // Act
    response.next();

    // Assert
    expect(checklistSession.clearSessionCaches).toHaveBeenCalledTimes(1);
    expect(authService.clearSession).toHaveBeenCalledTimes(1);
    expect(checklistSession.purgeAccountStorage).toHaveBeenCalledWith(1);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  // Cenário: outra conta entra antes de o servidor confirmar a exclusão.
  // Objetivo: só os dados da conta excluída são apagados.
  it('should only purge the deleted account when another one signed in meanwhile', async () => {
    // Arrange
    const response = new Subject<void>();
    accountApi.deleteAccount.mockReturnValue(response);
    const fixture = TestBed.createComponent(DeleteAccountPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance['form'].patchValue({
      currentPassword: 'Str0ng!Password1',
      confirmation: 'DELETE',
      understandPermanent: true,
    });
    fixture.componentInstance['onConfirmDelete']();
    authService.user.update((current) => current && { ...current, id: 2 });

    // Act
    response.next();

    // Assert
    expect(checklistSession.clearSessionCaches).not.toHaveBeenCalled();
    expect(authService.clearSession).not.toHaveBeenCalled();
    expect(checklistSession.purgeAccountStorage).toHaveBeenCalledWith(1);
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
