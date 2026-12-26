import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import {
  EXTERNAL_IDENTITY_CLIENTS,
  MICROSOFT_MSAL_CONFIG,
  MULTIPLE_EXTERNAL_LINKS_ENABLED,
} from '../../../../core/external-identity';
import { FakeExternalIdentityClient } from '../../../../core/external-identity/fake-external-identity-client.mock';
import { AccountApiError, AuthUser } from '../../../../core/models';
import { ChecklistVersionType } from '../../../../core/models/enums';
import {
  DEFAULT_CHECKLIST_CHROME_PREFERENCES,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../../../../core/repositories';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccountApiService,
  AuthService,
  ChecklistSessionService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { ScopedStorageMaintenanceService } from '../../../../core/storage/scoped-storage-maintenance.service';
import { StorageScopeService } from '../../../../core/storage/storage-scope.service';
import { LinkedAccountsPanelComponent } from './linked-accounts-panel.component';

function user(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 1,
    login: 'alice',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    hasPassword: true,
    hasEmail: true,
    linkedProviders: [],
    ...overrides,
  };
}

describe('LinkedAccountsPanelComponent', () => {
  let google: FakeExternalIdentityClient;
  let microsoft: FakeExternalIdentityClient;
  let flags: { multipleLinks: boolean; msal: boolean };
  let authUser: ReturnType<typeof signal<AuthUser | null>>;
  let accountApi: {
    refreshCurrentUser: jest.Mock;
    linkExternalProvider: jest.Mock;
    unlinkExternalProvider: jest.Mock;
    unlinkAllExternalProviders: jest.Mock;
  };
  let authMock: { user: typeof authUser; isAuthenticated: () => boolean; clearSession: jest.Mock };
  let checklistSession: { clearSessionCaches: jest.Mock; purgeAccountStorage: jest.Mock };
  let router: { navigate: jest.Mock };
  let feedback: { success: jest.Mock; error: jest.Mock; confirm: jest.Mock };
  let fixture: ComponentFixture<LinkedAccountsPanelComponent>;

  async function render(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(LinkedAccountsPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function query(el: HTMLElement, testId: string): HTMLElement | null {
    return el.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  }

  beforeEach(async () => {
    google = new FakeExternalIdentityClient('Google');
    microsoft = new FakeExternalIdentityClient('Microsoft');
    flags = { multipleLinks: false, msal: false };
    authUser = signal<AuthUser | null>(user());
    accountApi = {
      refreshCurrentUser: jest.fn(() => of(authUser())),
      linkExternalProvider: jest.fn(() => {
        authUser.set(user({ linkedProviders: ['Google'] }));
        return of(authUser());
      }),
      unlinkExternalProvider: jest.fn(() => {
        authUser.set(user({ linkedProviders: [] }));
        return of(authUser());
      }),
      unlinkAllExternalProviders: jest.fn(() => {
        authUser.set(user({ linkedProviders: [] }));
        return of(authUser());
      }),
    };
    authMock = { user: authUser, isAuthenticated: () => true, clearSession: jest.fn() };
    checklistSession = { clearSessionCaches: jest.fn(), purgeAccountStorage: jest.fn() };
    router = { navigate: jest.fn(() => Promise.resolve(true)) };
    feedback = { success: jest.fn(), error: jest.fn(), confirm: jest.fn(() => of(true)) };

    await TestBed.configureTestingModule({
      imports: [LinkedAccountsPanelComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: AccountApiService, useValue: accountApi },
        { provide: AuthService, useValue: authMock },
        { provide: ChecklistSessionService, useValue: checklistSession },
        { provide: Router, useValue: router },
        { provide: UiFeedbackHostService, useValue: feedback },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: google, multi: true },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: microsoft, multi: true },
        { provide: MULTIPLE_EXTERNAL_LINKS_ENABLED, useFactory: () => flags.multipleLinks },
        {
          provide: MICROSOFT_MSAL_CONFIG,
          useFactory: () => ({
            enabled: flags.msal,
            clientId: '11111111-2222-3333-4444-555555555555',
            authority: 'https://login.microsoftonline.com/common',
            redirectPath: '/msal-redirect.html',
          }),
        },
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('en-US', {
      ui: { authProviderNameGoogle: 'Google', authProviderNameMicrosoft: 'Microsoft' },
      profile: {
        account: {
          delete: {
            success: 'Account deleted.',
            typeDeleteLabel: 'Type DELETE',
            confirming: 'Working',
            cancel: 'Cancel',
            externalReauthLabel: 'Confirm with {{provider}}',
            externalReauthDone: 'Confirmed.',
            externalReauthUnavailable: 'Provider unavailable.',
          },
          linkedAccounts: {
            title: 'Linked accounts',
            linked: 'Linked',
            notLinked: 'Not linked',
            unlink: 'Unlink',
            unlinkAll: 'Unlink all',
            unlinkConfirmTitle: 'Unlink {{provider}}?',
            unlinkAllConfirmTitle: 'Unlink all providers?',
            unlinkAllConfirmMessage: 'Unlinking: {{provider}}.',
            unlinkAllSuccess: 'Unlinked: {{provider}}.',
            unlinkDeletesAccountHint: 'Unlinking {{provider}} deletes the account.',
            deleteWarningTitle: 'This will delete your account',
            deleteWarningMessage: 'Account, checklists, links and data erased permanently.',
            deleteWarningAlternative: 'Keep at least one provider linked.',
            deleteWarningConfirm: 'Unlink and delete account',
            popupError: 'Could not open the provider window.',
            linkSuccess: '{{provider}} linked.',
            unlinkSuccess: '{{provider}} unlinked.',
            errorFallback: 'Failed.',
          },
        },
      },
    });
    TestBed.inject(TranslateService).use('en-US');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should refresh the current user and show Google as not linked with the link button', async () => {
    const el = await render();

    expect(accountApi.refreshCurrentUser).toHaveBeenCalledTimes(1);
    expect(query(el, 'linked-account-status-Google')?.textContent).toContain('Not linked');
    expect(query(el, 'external-sign-in-Google')).not.toBeNull();
    expect(google.renders[0].options.mode).toBe('link');
    expect(el.textContent).not.toContain('@');
  });

  it('should link with the emitted id_token and report success', async () => {
    const el = await render();

    google.emitIdToken('link-token');
    fixture.detectChanges();

    expect(accountApi.linkExternalProvider).toHaveBeenCalledWith('Google', 'link-token');
    expect(feedback.success).toHaveBeenCalledWith('Google linked.');
    expect(query(el, 'linked-account-status-Google')?.textContent).toContain('Linked');
    expect(query(el, 'linked-account-unlink-Google')).not.toBeNull();
  });

  it('should unlink after confirmation', async () => {
    authUser.set(user({ linkedProviders: ['Google'] }));
    const el = await render();

    query(el, 'linked-account-unlink-Google')!.click();
    fixture.detectChanges();

    expect(feedback.confirm).toHaveBeenCalledWith(expect.objectContaining({ danger: true }));
    expect(accountApi.unlinkExternalProvider).toHaveBeenCalledWith('Google');
    expect(feedback.success).toHaveBeenCalledWith('Google unlinked.');
  });

  it('should not unlink when the confirmation is cancelled', async () => {
    authUser.set(user({ linkedProviders: ['Google'] }));
    feedback.confirm.mockReturnValue(of(false));
    const el = await render();

    query(el, 'linked-account-unlink-Google')!.click();

    expect(accountApi.unlinkExternalProvider).not.toHaveBeenCalled();
  });

  it('should show the localized server error on conflict', async () => {
    accountApi.linkExternalProvider.mockReturnValue(
      throwError(
        () =>
          new AccountApiError(
            'Linked to another account.',
            'Auth.ExternalAlreadyLinkedToAnotherAccount',
            409,
          ),
      ),
    );
    const el = await render();

    google.emitIdToken('token');
    fixture.detectChanges();

    expect(query(el, 'linked-accounts-server-error')?.textContent).toContain(
      'Linked to another account.',
    );
    expect(feedback.error).toHaveBeenCalledWith('Linked to another account.');
  });

  it('should hide the panel when no provider is enabled nor linked', async () => {
    google.setEnabled(false);
    microsoft.setEnabled(false);
    const el = await render();

    expect(query(el, 'linked-accounts-panel')).toBeNull();
  });

  it('Rows_WhenGoogleLinkedAndMultipleDisabled_ShouldNotOfferMicrosoftLink', async () => {
    // Cenário: flag de múltiplos vínculos desligada, Google já vinculado. Objetivo: sem Vincular Microsoft.
    flags.msal = true;
    authUser.set(user({ linkedProviders: ['Google'] }));

    const el = await render();

    expect(query(el, 'linked-account-Microsoft')).not.toBeNull();
    expect(query(el, 'external-sign-in-Microsoft')).toBeNull();
    expect(microsoft.renders).toHaveLength(0);
  });

  it('Rows_WhenGoogleLinkedAndMultipleEnabledAndMsalEnabled_ShouldOfferMicrosoftLink', async () => {
    // Cenário: flags ligadas, Google vinculado. Objetivo: Microsoft oferece vínculo em modo link.
    flags.multipleLinks = true;
    flags.msal = true;
    authUser.set(user({ linkedProviders: ['Google'] }));

    const el = await render();

    expect(query(el, 'external-sign-in-Microsoft')).not.toBeNull();
    expect(microsoft.renders[0].options.mode).toBe('link');
    expect(query(el, 'linked-account-unlink-Google')).not.toBeNull();
  });

  it('Rows_WhenMicrosoftEnabledButMsalDisabled_ShouldNotOfferLink', async () => {
    // Cenário: múltiplos vínculos ligado, MSAL desligado. Objetivo: Microsoft nunca oferece vínculo.
    flags.multipleLinks = true;
    flags.msal = false;

    const el = await render();

    expect(query(el, 'external-sign-in-Microsoft')).toBeNull();
    expect(query(el, 'external-sign-in-Google')).not.toBeNull();
  });

  it('Rows_WhenNoLinksAndMultipleDisabled_ShouldOfferAnyEnabledProvider', async () => {
    // Cenário: conta sem vínculos, flag de múltiplos desligado. Objetivo: qualquer provedor ativo pode ser vinculado.
    flags.msal = true;

    const el = await render();

    expect(query(el, 'external-sign-in-Google')).not.toBeNull();
    expect(query(el, 'external-sign-in-Microsoft')).not.toBeNull();
  });

  it('Link_WhenServerReturnsForbidden_ShouldShowLocalizedError', async () => {
    // Cenário: servidor responde 403 de múltiplos vínculos desativado. Objetivo: mensagem localizada visível.
    flags.multipleLinks = true;
    flags.msal = true;
    accountApi.linkExternalProvider.mockReturnValue(
      throwError(
        () =>
          new AccountApiError(
            'Linking more than one sign-in method is not enabled.',
            'Auth.ExternalMultipleLinksDisabled',
            403,
          ),
      ),
    );
    authUser.set(user({ linkedProviders: ['Google'] }));
    const el = await render();

    microsoft.emitIdToken('ms-token');
    fixture.detectChanges();

    expect(accountApi.linkExternalProvider).toHaveBeenCalledWith('Microsoft', 'ms-token');
    expect(query(el, 'linked-accounts-server-error')?.textContent).toContain(
      'Linking more than one sign-in method is not enabled.',
    );
  });

  it('Rows_ShouldNotRenderProviderPersonalData', async () => {
    // Cenário: conta com vínculo. Objetivo: apenas o status é exibido, nunca e-mail/nome do provedor.
    authUser.set(user({ linkedProviders: ['Google'] }));

    const el = await render();

    expect(el.textContent).not.toMatch(/@|gmail|outlook/i);
  });

  describe('unlink actions (FE-5)', () => {
    const DIALOG = 'linked-accounts-deletion-dialog';

    function type(el: HTMLElement, value: string): void {
      const input = query(el, 'linked-accounts-deletion-confirmation') as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    function understand(el: HTMLElement): void {
      (query(el, 'linked-accounts-deletion-understand') as HTMLInputElement).click();
      fixture.detectChanges();
    }

    function confirmButton(el: HTMLElement): HTMLButtonElement {
      return query(el, 'linked-accounts-deletion-confirm') as HTMLButtonElement;
    }

    /** Conta sem senha com um único vínculo (Google): desvincular apaga a conta. */
    async function renderPasswordlessWithGoogle(): Promise<HTMLElement> {
      authUser.set(user({ hasPassword: false, hasEmail: false, linkedProviders: ['Google'] }));
      return render();
    }

    async function openDeletionDialog(el: HTMLElement, testId: string): Promise<void> {
      query(el, testId)!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    it('Rows_EachLinkedProvider_ShouldHaveOwnUnlinkButtonAndNoCheckbox', async () => {
      // Cenário: conta com senha e dois provedores vinculados. Objetivo: um botão Desvincular por linha, sem caixas de seleção.
      flags.multipleLinks = true;
      flags.msal = true;
      authUser.set(user({ linkedProviders: ['Google', 'Microsoft'] }));

      const el = await render();

      expect(query(el, 'linked-account-unlink-Google')).not.toBeNull();
      expect(query(el, 'linked-account-unlink-Microsoft')).not.toBeNull();
      expect(el.querySelector('input[type="checkbox"]')).toBeNull();
    });

    it('Unlink_RowButton_ShouldCallApiOnlyForThatProvider', async () => {
      // Cenário: dois vínculos e botão da linha da Microsoft. Objetivo: só a Microsoft é desvinculada, sem confirmação de exclusão.
      flags.multipleLinks = true;
      flags.msal = true;
      authUser.set(user({ hasPassword: false, linkedProviders: ['Google', 'Microsoft'] }));
      const el = await render();

      query(el, 'linked-account-unlink-Microsoft')!.click();
      fixture.detectChanges();

      expect(accountApi.unlinkExternalProvider).toHaveBeenCalledTimes(1);
      expect(accountApi.unlinkExternalProvider).toHaveBeenCalledWith('Microsoft');
      expect(accountApi.unlinkAllExternalProviders).not.toHaveBeenCalled();
      expect(query(el, DIALOG)).toBeNull();
    });

    it('Unlink_LastMethodWithoutPassword_ShouldShowAccountDeletionWarning', async () => {
      // Cenário: conta sem senha, único vínculo. Objetivo: aviso de exclusão de conta no lugar da confirmação comum, sem chamar a API.
      const el = await renderPasswordlessWithGoogle();

      expect(query(el, 'linked-account-deletes-hint-Google')?.textContent).toContain(
        'Unlinking Google deletes the account.',
      );
      await openDeletionDialog(el, 'linked-account-unlink-Google');

      expect(query(el, DIALOG)).not.toBeNull();
      expect(query(el, 'linked-accounts-deletion-warning')?.textContent).toContain(
        'erased permanently',
      );
      expect(feedback.confirm).not.toHaveBeenCalled();
      expect(accountApi.unlinkExternalProvider).not.toHaveBeenCalled();
    });

    it('Unlink_LastLinkWithPassword_ShouldBeCommonUnlinkWithoutWarning', async () => {
      // Cenário: conta com senha, único vínculo. Objetivo: desvínculo comum (confirmação simples), sem aviso de exclusão.
      authUser.set(user({ hasPassword: true, linkedProviders: ['Google'] }));
      const el = await render();

      query(el, 'linked-account-unlink-Google')!.click();
      fixture.detectChanges();

      expect(query(el, 'linked-account-deletes-hint-Google')).toBeNull();
      expect(query(el, DIALOG)).toBeNull();
      expect(feedback.confirm).toHaveBeenCalledTimes(1);
      expect(accountApi.unlinkExternalProvider).toHaveBeenCalledWith('Google');
    });

    it('Unlink_AccountDeletionWithoutReauthOrConfirmation_ShouldNotCallApi', async () => {
      // Cenário: aviso aberto, mas falta a reautenticação, a palavra ou o entendimento. Objetivo: confirmar fica bloqueado.
      const el = await renderPasswordlessWithGoogle();
      await openDeletionDialog(el, 'linked-account-unlink-Google');

      expect(confirmButton(el).disabled).toBe(true);
      confirmButton(el).click();

      type(el, 'DELETE');
      understand(el);
      expect(confirmButton(el).disabled).toBe(true);

      google.emitIdToken('fresh');
      fixture.detectChanges();
      type(el, 'delete');
      expect(confirmButton(el).disabled).toBe(true);
      expect(accountApi.unlinkExternalProvider).not.toHaveBeenCalled();
    });

    it('Unlink_ReauthCancelled_ShouldNotCallApi', async () => {
      // Cenário: usuário cancela o popup do provedor (nenhum id_token chega). Objetivo: mesmo com palavra e entendimento, nada é chamado.
      const el = await renderPasswordlessWithGoogle();
      await openDeletionDialog(el, 'linked-account-unlink-Google');

      type(el, 'DELETE');
      understand(el);
      confirmButton(el).click();

      expect(confirmButton(el).disabled).toBe(true);
      expect(accountApi.unlinkExternalProvider).not.toHaveBeenCalled();
    });

    it('Unlink_AccountDeletionConfirmed_ShouldSendConfirmationLogoutAndNavigateHome', async () => {
      // Cenário: aviso, DELETE, entendimento e id_token novo. Objetivo: API com a reautenticação, logout e volta ao início.
      accountApi.unlinkExternalProvider.mockReturnValue(
        of(user({ linkedProviders: [], accountDeleted: true })),
      );
      const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
      const scope = TestBed.inject(StorageScopeService);
      preferences.saveEditionChoice(ChecklistVersionType.Minimal);
      scope.activate(1);
      preferences.saveEditionChoice(ChecklistVersionType.Complete);
      preferences.saveChecklistChrome(DEFAULT_CHECKLIST_CHROME_PREFERENCES);
      checklistSession.purgeAccountStorage.mockImplementation((id: number) =>
        TestBed.inject(ScopedStorageMaintenanceService).purgeUserScope(id),
      );
      const el = await renderPasswordlessWithGoogle();
      await openDeletionDialog(el, 'linked-account-unlink-Google');
      authMock.clearSession.mockImplementation(() => authUser.set(null));

      google.emitIdToken('fresh-id-token');
      fixture.detectChanges();
      type(el, 'DELETE');
      understand(el);
      expect(confirmButton(el).disabled).toBe(false);
      confirmButton(el).click();
      fixture.detectChanges();

      expect(accountApi.unlinkExternalProvider).toHaveBeenCalledWith('Google', {
        externalProvider: 'Google',
        externalIdToken: 'fresh-id-token',
      });
      expect(checklistSession.clearSessionCaches).toHaveBeenCalled();
      expect(preferences.getEditionChoice()).toBeNull();
      expect(preferences.getChecklistChrome()).toBeNull();
      expect(authMock.clearSession).toHaveBeenCalled();
      expect(checklistSession.purgeAccountStorage).toHaveBeenCalledWith(1);
      scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
      expect(preferences.getEditionChoice()).toBe(ChecklistVersionType.Minimal);
      expect(feedback.success).toHaveBeenCalledWith('Account deleted.');
      expect(router.navigate).toHaveBeenCalledWith([...APP_ROUTE_COMMANDS.landing], {
        replaceUrl: true,
      });
      expect(query(el, DIALOG)).toBeNull();
    });

    it('Unlink_AccountDeletionCancelled_ShouldNotCallApi', async () => {
      // Cenário: usuário cancela o aviso de exclusão. Objetivo: diálogo fecha e nada é chamado.
      const el = await renderPasswordlessWithGoogle();
      await openDeletionDialog(el, 'linked-account-unlink-Google');

      query(el, 'linked-accounts-deletion-cancel')!.click();
      fixture.detectChanges();

      expect(query(el, DIALOG)).toBeNull();
      expect(accountApi.unlinkExternalProvider).not.toHaveBeenCalled();
      expect(authMock.clearSession).not.toHaveBeenCalled();
    });

    it('Unlink_AccountDeletionWhenServerRejectsReauth_ShouldShowLocalizedErrorAndDiscardToken', async () => {
      // Cenário: 401 de reautenticação expirada. Objetivo: erro localizado no diálogo, token descartado, sem logout.
      accountApi.unlinkExternalProvider.mockReturnValue(
        throwError(
          () => new AccountApiError('Confirmation expired.', 'Auth.ExternalReauthExpired', 401),
        ),
      );
      const el = await renderPasswordlessWithGoogle();
      await openDeletionDialog(el, 'linked-account-unlink-Google');
      google.emitIdToken('stale');
      fixture.detectChanges();
      type(el, 'DELETE');
      understand(el);

      confirmButton(el).click();
      fixture.detectChanges();

      expect(query(el, 'linked-accounts-deletion-error')?.textContent).toContain(
        'Confirmation expired.',
      );
      expect(confirmButton(el).disabled).toBe(true);
      expect(authMock.clearSession).not.toHaveBeenCalled();
    });

    it('Unlink_AccountDeletionWhenReauthUnavailable_ShouldExplainAndBlockDeletion', async () => {
      // Cenário: só Microsoft vinculada e MSAL desligado (sem id_token novo). Objetivo: explicar e não permitir a exclusão.
      microsoft.freshTokenSupported = false;
      authUser.set(user({ hasPassword: false, hasEmail: false, linkedProviders: ['Microsoft'] }));
      const el = await render();
      await openDeletionDialog(el, 'linked-account-unlink-Microsoft');

      type(el, 'DELETE');
      understand(el);

      expect(query(el, 'linked-accounts-deletion-reauth-unavailable')).not.toBeNull();
      expect(confirmButton(el).disabled).toBe(true);
      expect(accountApi.unlinkExternalProvider).not.toHaveBeenCalled();
    });

    it('UnlinkAll_ButtonVisibilityFollowsLinks', async () => {
      // Cenário: sem vínculos e com um vínculo. Objetivo: Desvincular todos só aparece com pelo menos um vínculo.
      let el = await render();
      expect(query(el, 'linked-accounts-unlink-all')).toBeNull();

      authUser.set(user({ linkedProviders: ['Google'] }));
      fixture.detectChanges();
      el = fixture.nativeElement as HTMLElement;
      expect(query(el, 'linked-accounts-unlink-all')).not.toBeNull();
    });

    it('UnlinkAll_WithPasswordAfterConfirm_ShouldCallApiAndRefreshRows', async () => {
      // Cenário: conta com senha e dois vínculos. Objetivo: confirmação lista os provedores, API única e linhas atualizadas.
      flags.multipleLinks = true;
      flags.msal = true;
      authUser.set(user({ linkedProviders: ['Google', 'Microsoft'] }));
      const el = await render();

      query(el, 'linked-accounts-unlink-all')!.click();
      fixture.detectChanges();

      expect(feedback.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ danger: true, message: 'Unlinking: Google, Microsoft.' }),
      );
      expect(accountApi.unlinkAllExternalProviders).toHaveBeenCalledWith();
      expect(accountApi.unlinkExternalProvider).not.toHaveBeenCalled();
      expect(feedback.success).toHaveBeenCalledWith('Unlinked: Google, Microsoft.');
      expect(query(el, 'linked-account-status-Google')?.textContent).toContain('Not linked');
    });

    it('UnlinkAll_WithoutPassword_ShouldOpenAccountDeletionWarningAndSendConfirmation', async () => {
      // Cenário: conta sem senha clica em Desvincular todos. Objetivo: mesmo nível da exclusão de conta e chamada com a reautenticação.
      accountApi.unlinkAllExternalProviders.mockReturnValue(
        of(user({ linkedProviders: [], accountDeleted: true })),
      );
      const el = await renderPasswordlessWithGoogle();
      await openDeletionDialog(el, 'linked-accounts-unlink-all');

      expect(query(el, DIALOG)).not.toBeNull();
      expect(feedback.confirm).not.toHaveBeenCalled();
      google.emitIdToken('fresh-id-token');
      fixture.detectChanges();
      type(el, 'DELETE');
      understand(el);
      confirmButton(el).click();
      fixture.detectChanges();

      expect(accountApi.unlinkAllExternalProviders).toHaveBeenCalledWith({
        externalProvider: 'Google',
        externalIdToken: 'fresh-id-token',
      });
      expect(authMock.clearSession).toHaveBeenCalled();
      expect(checklistSession.purgeAccountStorage).toHaveBeenCalledWith(1);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('UnlinkAll_WhenServerDeletesTheAccount_ShouldPurgeItsBrowserData', async () => {
      // Cenário: desvínculo comum em que o servidor informa a conta excluída. Objetivo: apagar os dados dela no navegador.
      // Arrange
      accountApi.unlinkAllExternalProviders.mockReturnValue(
        of(user({ linkedProviders: [], accountDeleted: true })),
      );
      authUser.set(user({ linkedProviders: ['Google'] }));
      const el = await render();

      // Act
      query(el, 'linked-accounts-unlink-all')!.click();
      fixture.detectChanges();

      // Assert
      expect(checklistSession.purgeAccountStorage).toHaveBeenCalledWith(1);
    });

    it.each([
      ['dialog', true],
      ['confirmation', false],
    ])(
      'Unlink_PanelDestroyedBeforeTheResponse_ShouldStillPurge (%s)',
      async (_path, isPasswordless) => {
        // Cenário: a tela é destruída antes de o servidor confirmar a exclusão da conta.
        // Objetivo: limpar e apagar os dados dela mesmo assim, sem forçar navegação.
        // Arrange
        const response = new Subject<AuthUser>();
        accountApi.unlinkExternalProvider.mockReturnValue(response);
        let el: HTMLElement;
        if (isPasswordless) {
          el = await renderPasswordlessWithGoogle();
          await openDeletionDialog(el, 'linked-account-unlink-Google');
          google.emitIdToken('fresh-id-token');
          fixture.detectChanges();
          type(el, 'DELETE');
          understand(el);
          confirmButton(el).click();
        } else {
          authUser.set(user({ linkedProviders: ['Google'] }));
          el = await render();
          query(el, 'linked-account-unlink-Google')!.click();
        }
        fixture.destroy();

        // Act
        response.next(user({ linkedProviders: [], accountDeleted: true }));

        // Assert
        expect(checklistSession.clearSessionCaches).toHaveBeenCalledTimes(1);
        expect(authMock.clearSession).toHaveBeenCalledTimes(1);
        expect(checklistSession.purgeAccountStorage).toHaveBeenCalledWith(1);
        expect(router.navigate).not.toHaveBeenCalled();
      },
    );

    it('Unlink_AnotherAccountSignedInBeforeTheResponse_ShouldOnlyPurgeTheDeletedOne', async () => {
      // Cenário: outra conta entra antes de o servidor confirmar a exclusão.
      // Objetivo: só os dados da conta excluída são apagados.
      // Arrange
      const response = new Subject<AuthUser>();
      accountApi.unlinkExternalProvider.mockReturnValue(response);
      authUser.set(user({ linkedProviders: ['Google'] }));
      const el = await render();
      query(el, 'linked-account-unlink-Google')!.click();
      authUser.set(user({ id: 2 }));

      // Act
      response.next(user({ linkedProviders: [], accountDeleted: true }));

      // Assert
      expect(checklistSession.clearSessionCaches).not.toHaveBeenCalled();
      expect(authMock.clearSession).not.toHaveBeenCalled();
      expect(checklistSession.purgeAccountStorage).toHaveBeenCalledWith(1);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('UnlinkActions_WhenCancelled_ShouldNotCallApi', async () => {
      // Cenário: usuário cancela a confirmação comum (linha e todos). Objetivo: nenhuma chamada.
      authUser.set(user({ linkedProviders: ['Google'] }));
      feedback.confirm.mockReturnValue(of(false));
      const el = await render();

      query(el, 'linked-account-unlink-Google')!.click();
      query(el, 'linked-accounts-unlink-all')!.click();

      expect(accountApi.unlinkExternalProvider).not.toHaveBeenCalled();
      expect(accountApi.unlinkAllExternalProviders).not.toHaveBeenCalled();
    });

    it('UnlinkActions_WhenServerReturnsUnprocessable_ShouldShowLocalizedError', async () => {
      // Cenário: backend responde 422 (trava da última forma de login). Objetivo: mensagem localizada no painel e no feedback.
      accountApi.unlinkAllExternalProviders.mockReturnValue(
        throwError(
          () =>
            new AccountApiError(
              'This is your only sign-in method.',
              'Auth.ExternalUnlinkWouldLockAccount',
              422,
            ),
        ),
      );
      authUser.set(user({ linkedProviders: ['Google'] }));
      const el = await render();

      query(el, 'linked-accounts-unlink-all')!.click();
      fixture.detectChanges();

      expect(query(el, 'linked-accounts-server-error')?.textContent).toContain(
        'This is your only sign-in method.',
      );
      expect(feedback.error).toHaveBeenCalledWith('This is your only sign-in method.');
    });

    it('Link_WhenProviderPopupFails_ShouldShowLocalizedPopupError', async () => {
      // Cenário: o popup do provedor falha ao vincular. Objetivo: mensagem localizada visível no painel.
      const el = await render();

      google.emitError();
      fixture.detectChanges();

      expect(query(el, 'linked-accounts-server-error')?.textContent).toContain(
        'Could not open the provider window.',
      );
    });
  });
});
