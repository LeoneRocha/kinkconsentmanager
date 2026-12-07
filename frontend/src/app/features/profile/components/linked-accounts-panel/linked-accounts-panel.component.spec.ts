import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { EXTERNAL_IDENTITY_CLIENTS } from '../../../../core/external-identity';
import { FakeExternalIdentityClient } from '../../../../core/external-identity/fake-external-identity-client.mock';
import { AccountApiError, AuthUser } from '../../../../core/models';
import { AccountApiService, AuthService, UiFeedbackHostService } from '../../../../core/services';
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
  let authUser: ReturnType<typeof signal<AuthUser | null>>;
  let accountApi: {
    refreshCurrentUser: jest.Mock;
    linkExternalProvider: jest.Mock;
    unlinkExternalProvider: jest.Mock;
  };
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
    };
    feedback = { success: jest.fn(), error: jest.fn(), confirm: jest.fn(() => of(true)) };

    await TestBed.configureTestingModule({
      imports: [LinkedAccountsPanelComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: AccountApiService, useValue: accountApi },
        { provide: AuthService, useValue: { user: authUser, isAuthenticated: () => true } },
        { provide: UiFeedbackHostService, useValue: feedback },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: google, multi: true },
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('en-US', {
      ui: { authProviderNameGoogle: 'Google' },
      profile: {
        account: {
          linkedAccounts: {
            title: 'Linked accounts',
            linked: 'Linked',
            notLinked: 'Not linked',
            unlink: 'Unlink',
            unlinkWouldLock: 'Only way to sign in with {{provider}}.',
            linkSuccess: '{{provider}} linked.',
            unlinkSuccess: '{{provider}} unlinked.',
            errorFallback: 'Failed.',
          },
        },
      },
    });
    TestBed.inject(TranslateService).use('en-US');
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

  it('should block unlinking the only sign-in method of an account without password', async () => {
    authUser.set(user({ hasPassword: false, hasEmail: false, linkedProviders: ['Google'] }));
    const el = await render();

    const unlink = query(el, 'linked-account-unlink-Google') as HTMLButtonElement;
    expect(unlink.disabled).toBe(true);
    expect(query(el, 'linked-account-lock-hint-Google')?.textContent).toContain(
      'Only way to sign in with Google.',
    );
    unlink.click();
    expect(feedback.confirm).not.toHaveBeenCalled();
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
    const el = await render();

    expect(query(el, 'linked-accounts-panel')).toBeNull();
  });
});
