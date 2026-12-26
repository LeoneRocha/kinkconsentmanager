import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { EXTERNAL_IDENTITY_CLIENTS } from '../../../../core/external-identity';
import { FakeExternalIdentityClient } from '../../../../core/external-identity/fake-external-identity-client.mock';
import { AuthApiError } from '../../../../core/models';
import {
  BROWSER_STORAGE_REPOSITORY_TOKEN,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../../../../core/repositories';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AuthService,
  ChecklistAutosaveService,
  TermsAcceptanceModalService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { AuthExternalSectionComponent } from './auth-external-section.component';

describe('AuthExternalSectionComponent', () => {
  let google: FakeExternalIdentityClient;
  let microsoft: FakeExternalIdentityClient;
  let authService: { loginWithExternalProvider: jest.Mock };
  let autosave: { syncOnSessionStarted: jest.Mock };
  let profileState: { prefetchOnLoginAsync: jest.Mock };
  let feedback: { success: jest.Mock; info: jest.Mock; warning: jest.Mock; error: jest.Mock };
  let router: { navigate: jest.Mock };
  let termsModal: { handlePostLoginTerms: jest.Mock };
  let fixture: ComponentFixture<AuthExternalSectionComponent>;

  function session(isNewAccount: boolean, hasAcceptedCurrentTerms = true) {
    return {
      accessToken: 'a',
      refreshToken: 'r',
      expiresAtUtc: '',
      user: {
        id: 1,
        login: 'user_ab12cd34',
        isActive: true,
        createdAt: '',
        hasAcceptedCurrentTerms,
      },
      isNewAccount,
    };
  }

  async function render(mode: 'signin' | 'signup' = 'signin'): Promise<HTMLElement> {
    fixture = TestBed.createComponent(AuthExternalSectionComponent);
    fixture.componentRef.setInput('mode', mode);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    google = new FakeExternalIdentityClient('Google');
    microsoft = new FakeExternalIdentityClient('Microsoft');
    microsoft.setEnabled(false);
    authService = { loginWithExternalProvider: jest.fn(() => of(session(false))) };
    autosave = { syncOnSessionStarted: jest.fn(() => Promise.resolve()) };
    profileState = { prefetchOnLoginAsync: jest.fn(() => Promise.resolve()) };
    feedback = { success: jest.fn(), info: jest.fn(), warning: jest.fn(), error: jest.fn() };
    router = { navigate: jest.fn(() => Promise.resolve(true)) };
    termsModal = {
      handlePostLoginTerms: jest.fn((_accepted: boolean | undefined, onAccepted: () => void) =>
        onAccepted(),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [AuthExternalSectionComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: AuthService, useValue: authService },
        { provide: ChecklistAutosaveService, useValue: autosave },
        { provide: UserProfileStateService, useValue: profileState },
        { provide: UiFeedbackHostService, useValue: feedback },
        { provide: TermsAcceptanceModalService, useValue: termsModal },
        { provide: Router, useValue: router },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: google, multi: true },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: microsoft, multi: true },
      ],
    }).compileComponents();
    TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).clear('local');

    TestBed.inject(TranslateService).setTranslation('en-US', {
      ui: {
        authLoginSuccess: 'Welcome back.',
        authExternalAccountCreated: 'Account created as {{login}}.',
        authExternalPrivacyNotice: 'We never store your Google e-mail.',
        authExternalModeToggleLabel: 'Choose sign-in window mode',
        authExternalModeRedirectLabel: 'Same tab (default)',
        authExternalModeRedirectHint: 'Redirects this page',
        authExternalModePopupLabel: 'Popup window',
        authExternalModePopupHint: 'Opens in popup',
      },
    });
    TestBed.inject(TranslateService).use('en-US');
  });

  it('should render the provider button for the page mode and the privacy notice', async () => {
    const el = await render('signup');

    expect(el.querySelector('[data-testid="auth-external-section"]')).not.toBeNull();
    expect(google.renders[0].options.mode).toBe('signup');
    expect(el.textContent).toContain('We never store your Google e-mail.');
  });

  it('should sign in an existing account and navigate to the dashboard', async () => {
    await render();

    google.emitIdToken('id-token');

    expect(authService.loginWithExternalProvider).toHaveBeenCalledWith('Google', 'id-token');
    expect(feedback.success).toHaveBeenCalledWith('Welcome back.');
    expect(autosave.syncOnSessionStarted).toHaveBeenCalled();
    expect(profileState.prefetchOnLoginAsync).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(APP_ROUTE_COMMANDS.dashboard);
  });

  it('should announce the generated login for new accounts', async () => {
    authService.loginWithExternalProvider.mockReturnValue(of(session(true)));
    await render('signup');

    google.emitIdToken('id-token');

    expect(feedback.info).toHaveBeenCalledWith('Account created as user_ab12cd34.');
    expect(feedback.success).not.toHaveBeenCalled();
  });

  it('should stay on the page when the backend rejects the token', async () => {
    authService.loginWithExternalProvider.mockReturnValue(
      throwError(
        () => new AuthApiError('Identity not confirmed.', 'Auth.ExternalTokenInvalid', 401),
      ),
    );
    await render();

    google.emitIdToken('bad');

    expect(router.navigate).not.toHaveBeenCalled();
    google.emitIdToken('retry');
    expect(authService.loginWithExternalProvider).toHaveBeenCalledTimes(2);
  });

  it('should render nothing when no provider is enabled', async () => {
    google.setEnabled(false);
    const el = await render();

    expect(el.querySelector('[data-testid="auth-external-section"]')).toBeNull();
  });

  it('should default to redirect mode and allow switching to popup via dropdown menu', async () => {
    const el = await render('signin');

    expect(google.renders).toHaveLength(1);
    expect(google.renders[0].options.uxMode).toBe('redirect');
    expect(el.querySelector('[data-testid="auth-external-mode-menu"]')).toBeNull();

    el.querySelector<HTMLButtonElement>('[data-testid="auth-external-mode-toggle"]')!.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="auth-external-mode-menu"]')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('[data-testid="auth-external-mode-popup"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="auth-external-mode-menu"]')).toBeNull();
    expect(google.renders).toHaveLength(2);
    expect(google.renders[1].options.uxMode).toBe('popup');
    expect(TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).getExternalUxMode()).toBe('popup');
  });

  // Cenário: modo popup salvo pelo repositório antes de abrir a página.
  // Objetivo: o botão é montado no modo salvo.
  it('should start in the mode saved in the preferences repository', async () => {
    // Arrange
    TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).saveExternalUxMode('popup');

    // Act
    await render();

    // Assert
    expect(google.renders[0].options.uxMode).toBe('popup');
  });

  it('should render Microsoft button alongside Google without duplicating mode toggle', async () => {
    microsoft.setEnabled(true);
    const el = await render('signin');

    expect(el.querySelector('[data-testid="external-sign-in-Google"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="external-sign-in-Microsoft"]')).not.toBeNull();
    expect(el.querySelectorAll('[data-testid="auth-external-mode-toggle"]')).toHaveLength(1);
    expect(microsoft.renders).toHaveLength(1);
  });

  it('should defer sync and profile prefetch until terms acceptance completes when hasAcceptedCurrentTerms is false', async () => {
    termsModal.handlePostLoginTerms.mockImplementationOnce(() => undefined);
    authService.loginWithExternalProvider.mockReturnValue(of(session(true, false)));
    await render('signup');

    google.emitIdToken('id-token');

    expect(termsModal.handlePostLoginTerms).toHaveBeenCalledWith(false, expect.any(Function));
    expect(autosave.syncOnSessionStarted).not.toHaveBeenCalled();
    expect(profileState.prefetchOnLoginAsync).not.toHaveBeenCalled();
  });
});
