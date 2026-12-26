import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { EXTERNAL_IDENTITY_CLIENTS } from '../../../../core/external-identity';
import { FakeExternalIdentityClient } from '../../../../core/external-identity/fake-external-identity-client.mock';
import { LoginResponse } from '../../../../core/models';
import {
  API_BASE_URL,
  AuthService,
  ChecklistAutosaveService,
  NetworkStatusService,
  TermsAcceptanceModalService,
  UiFeedbackHostService,
  USER_PROFILE_ENCRYPTED_CACHE_KEY,
  UserProfileStateService,
} from '../../../../core/services';
import { resolveScopedStorageKey } from '../../../../core/storage/storage-key-scope.helper';
import { settle } from '../../../../core/testing/settle';
import { SigninPageComponent } from './signin-page.component';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../../../../core/repositories';

/** Esvazia o armazenamento do navegador pelo repositório. */
function clearBrowserStorage(): void {
  const repository = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
  repository.clear('local');
  repository.clear('session');
}

describe('SigninPageComponent', () => {
  let fixture: ComponentFixture<SigninPageComponent>;
  let router: Router;
  let httpMock: HttpTestingController;
  let feedbackMock: jest.Mocked<
    Pick<UiFeedbackHostService, 'success' | 'info' | 'warning' | 'error'>
  >;
  let googleClient: FakeExternalIdentityClient;

  beforeEach(async () => {
    window.location.hash = '';
    feedbackMock = { success: jest.fn(), info: jest.fn(), warning: jest.fn(), error: jest.fn() };
    googleClient = new FakeExternalIdentityClient('Google');

    await TestBed.configureTestingModule({
      imports: [SigninPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: UiFeedbackHostService, useValue: feedbackMock },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: googleClient, multi: true },
      ],
    }).compileComponents();
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authLoginSuccess: 'Login realizado com sucesso!',
        authLoginTitle: 'Entrar',
        authNoAccountPrompt: 'Não tem cadastro?',
        authNoAccountCta: 'Clique aqui',
        authBack: 'Voltar',
        authAccountPendingActivation: 'Conta pendente de ativação.',
        authResendActivationSuccess: 'Reenvio aceito.',
        authErrorResendFailed: 'Falha ao reenviar.',
        authExternalAccountInactive: 'Esta conta está inativa.',
        authExternalAccountCreated: 'Conta criada com o login {{login}}.',
        authExternalError: 'Erro ao confirmar identidade.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(SigninPageComponent);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    window.location.hash = '';
    httpMock.verify();
    clearBrowserStorage();
  });

  it('should navigate to /sign_up when register switch is clicked', () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-switch-to-register-btn"]')!.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/sign_up']);
  });

  it('should login and navigate to dashboard', async () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    const identifier = hostEl.querySelector<HTMLInputElement>('#kcm-login-identifier')!;
    const password = hostEl.querySelector<HTMLInputElement>('#kcm-login-password')!;
    identifier.value = 'user.kink';
    identifier.dispatchEvent(new Event('input'));
    password.value = 'Strong@123';
    password.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    const futureExpiry = new Date(Date.now() + 3600_000).toISOString();
    const loginPayload: LoginResponse = {
      accessToken: 'jwt-token',
      refreshToken: 'refresh-token',
      expiresAtUtc: futureExpiry,
      refreshTokenExpiresAtUtc: futureExpiry,
      user: {
        id: 2,
        login: 'user.kink',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        lastLoginAt: null,
        hasAcceptedCurrentTerms: true,
      },
    };

    hostEl.querySelector('app-auth-login-form form')!.dispatchEvent(new Event('submit'));
    const loginReq = httpMock.expectOne('https://api.example.test/api/v1/auth/login');
    loginReq.flush({ isSuccess: true, statusCode: 200, data: loginPayload });
    await fixture.whenStable();

    const syncReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    syncReq.flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' });
    // O rascunho pendente só é lido depois de a conta responder.
    await settle();
    httpMock
      .expectOne('https://api.example.test/api/v1/checklists')
      .flush({}, { status: 500, statusText: 'Server Error' });

    const profileReq = httpMock.expectOne('https://api.example.test/api/v1/profile');
    profileReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 5,
        displayName: 'Kink User',
        roles: ['switch'],
        painTolerance: 'medium',
        theoreticalExperience: 'none',
        theoreticalExperienceYears: null,
        practicalExperience: 'none',
        practicalExperienceYears: null,
        relationshipTypes: [],
        locations: [],
        interestCategories: [],
        accountKind: 'General',
        planTier: 'Free',
        createdAt: '2026-12-05T12:00:00.000Z',
        updatedAt: '2026-12-05T12:00:00.000Z',
      },
    });
    const profileState = TestBed.inject(UserProfileStateService);
    await profileState.ensureLoadedAsync();
    await fixture.whenStable();

    expect(profileState.profile()?.displayName).toBe('Kink User');
    expect(
      TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).get(
        resolveScopedStorageKey(USER_PROFILE_ENCRYPTED_CACHE_KEY, 2),
      ),
    ).toEqual(expect.objectContaining({ __kcmEncryptedEnvelope: true }));
    expect(feedbackMock.success).toHaveBeenCalledWith('Login realizado com sucesso!');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  // Cenário: Clique no link de esqueci a senha no formulário de login.
  // Objetivo: Garantir navegação para /auth/forgot-password.
  it('should navigate to /auth/forgot-password when forgot link is clicked', () => {
    // Arrange
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-login-forgot-btn"]')!.click();

    // Assert
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/forgot-password']);
  });

  // Cenário: Login com senha correta em conta pendente (403 Auth.AccountPendingActivation) usando e-mail.
  // Objetivo: Não persistir sessão, trocar para o painel de reenvio pré-preenchido e reenviar o link via HTTP.
  it('should show resend panel on 403 pending activation and resend activation link', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;
    const identifier = hostEl.querySelector<HTMLInputElement>('#kcm-login-identifier')!;
    const password = hostEl.querySelector<HTMLInputElement>('#kcm-login-password')!;
    identifier.value = 'user@example.com';
    identifier.dispatchEvent(new Event('input'));
    password.value = 'Strong@123';
    password.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    // Act — login pendente
    hostEl.querySelector('app-auth-login-form form')!.dispatchEvent(new Event('submit'));
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/login')
      .flush(
        { isSuccess: false, messageKey: 'Auth.AccountPendingActivation' },
        { status: 403, statusText: 'Forbidden' },
      );
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert — painel de reenvio
    expect(hostEl.querySelector('app-auth-login-form')).toBeNull();
    expect(hostEl.querySelector('app-auth-resend-activation-form')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="auth-resend-info"]')?.textContent).toContain(
      'Conta pendente de ativação.',
    );
    expect(hostEl.querySelector<HTMLInputElement>('#kcm-resend-email')!.value).toBe(
      'user@example.com',
    );
    expect(TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).keys('local')).not.toContain(
      'kcm_auth_session_v1',
    );

    // Act — reenvio
    hostEl
      .querySelector('app-auth-resend-activation-form form')!
      .dispatchEvent(new Event('submit'));
    const resendReq = httpMock.expectOne('https://api.example.test/api/v1/auth/activate/resend');
    expect(resendReq.request.body).toEqual({ email: 'user@example.com' });
    resendReq.flush({ isSuccess: true, statusCode: 200 });
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert — reenvio aceito e retorno ao login
    expect(feedbackMock.success).toHaveBeenCalledWith('Reenvio aceito.');
    hostEl.querySelector<HTMLButtonElement>('[data-testid="auth-resend-signin-btn"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(hostEl.querySelector('app-auth-login-form')).not.toBeNull();
  });

  // Cenário: Login pendente informando apenas o login (sem @).
  // Objetivo: Abrir o painel de reenvio com e-mail vazio, exigindo que o usuário informe o e-mail.
  it('should leave resend email empty when pending login identifier is not an email', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;
    const identifier = hostEl.querySelector<HTMLInputElement>('#kcm-login-identifier')!;
    const password = hostEl.querySelector<HTMLInputElement>('#kcm-login-password')!;
    identifier.value = 'user.kink';
    identifier.dispatchEvent(new Event('input'));
    password.value = 'Strong@123';
    password.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    // Act
    hostEl.querySelector('app-auth-login-form form')!.dispatchEvent(new Event('submit'));
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/login')
      .flush(
        { isSuccess: false, messageKey: 'Auth.AccountPendingActivation' },
        { status: 403, statusText: 'Forbidden' },
      );
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    expect(hostEl.querySelector<HTMLInputElement>('#kcm-resend-email')!.value).toBe('');
  });

  it('should render external auth section inside the login card after form and footer', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const card = hostEl.querySelector('.auth-card')!;
    const children = Array.from(card.children);
    const form = card.querySelector('form')!;
    const externalHost = card.querySelector('app-auth-external-section')!;
    const external = externalHost?.querySelector('[data-testid="auth-external-section"]');
    const footer = card.querySelector('.auth-card__footer')!;

    expect(external).not.toBeNull();
    expect(children.indexOf(footer)).toBeGreaterThan(children.indexOf(form));
    expect(children.indexOf(externalHost)).toBeGreaterThan(children.indexOf(footer));
  });

  it('should exchange #ext_code from redirect callback, clear hash, and navigate to dashboard', async () => {
    window.location.hash = '#ext_code=one-time-redirect-code';
    const redirectFixture = TestBed.createComponent(SigninPageComponent);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    redirectFixture.detectChanges();

    expect(window.location.hash).toBe('');
    const exchangeReq = httpMock.expectOne(
      'https://api.example.test/api/v1/auth/external/exchange',
    );
    expect(exchangeReq.request.body).toEqual({ code: 'one-time-redirect-code' });
    const futureExpiry = new Date(Date.now() + 3600_000).toISOString();
    exchangeReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'jwt-token',
        refreshToken: 'refresh-token',
        expiresAtUtc: futureExpiry,
        refreshTokenExpiresAtUtc: futureExpiry,
        isNewAccount: true,
        user: {
          id: 9,
          login: 'velvet_fox_4821',
          isActive: true,
          createdAt: '2026-01-01T00:00:00Z',
          lastLoginAt: null,
          hasAcceptedCurrentTerms: true,
        },
      },
    });
    await redirectFixture.whenStable();

    httpMock
      .expectOne('https://api.example.test/api/v1/checklists/current')
      .flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' });
    await settle();
    httpMock
      .expectOne('https://api.example.test/api/v1/checklists')
      .flush({}, { status: 500, statusText: 'Server Error' });
    httpMock
      .expectOne('https://api.example.test/api/v1/profile')
      .flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' });

    expect(feedbackMock.info).toHaveBeenCalledWith('Conta criada com o login velvet_fox_4821.');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
    redirectFixture.destroy();
  });

  it('should show error feedback and clear hash on #ext_error from redirect callback', () => {
    window.location.hash = '#ext_error=account_inactive';
    const errorFixture = TestBed.createComponent(SigninPageComponent);

    errorFixture.detectChanges();

    expect(window.location.hash).toBe('');
    expect(feedbackMock.error).toHaveBeenCalledWith('Esta conta está inativa.');
    errorFixture.destroy();
  });

  it('should invoke terms acceptance modal on external redirect when terms were not accepted yet', async () => {
    const termsModal = TestBed.inject(TermsAcceptanceModalService);
    const profileState = TestBed.inject(UserProfileStateService);
    const postLoginSpy = jest
      .spyOn(termsModal, 'handlePostLoginTerms')
      .mockImplementation((_accepted, _onAccepted) => undefined);
    const prefetchSpy = jest.spyOn(profileState, 'prefetchOnLoginAsync');

    window.location.hash = '#ext_code=pending-terms-code';
    const redirectFixture = TestBed.createComponent(SigninPageComponent);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    redirectFixture.detectChanges();

    const exchangeReq = httpMock.expectOne(
      'https://api.example.test/api/v1/auth/external/exchange',
    );
    const futureExpiry = new Date(Date.now() + 3600_000).toISOString();
    exchangeReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'jwt-token',
        refreshToken: 'refresh-token',
        expiresAtUtc: futureExpiry,
        refreshTokenExpiresAtUtc: futureExpiry,
        isNewAccount: true,
        user: {
          id: 12,
          login: 'velvet_fox_9999',
          isActive: true,
          createdAt: '2026-01-01T00:00:00Z',
          lastLoginAt: null,
          hasAcceptedCurrentTerms: false,
        },
      },
    });
    await redirectFixture.whenStable();

    // UserProfileStateService.effect() dispara ensureLoadedAsync() ao autenticar; drena a requisição pendente.
    const profileRequests = httpMock.match('https://api.example.test/api/v1/profile');
    profileRequests.forEach((req) =>
      req.flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' }),
    );

    expect(postLoginSpy).toHaveBeenCalledWith(false, expect.any(Function), undefined);
    expect(navigateSpy).not.toHaveBeenCalledWith(['/dashboard']);
    expect(prefetchSpy).not.toHaveBeenCalled();
    httpMock.expectNone('https://api.example.test/api/v1/checklists/current');
    redirectFixture.destroy();
  });
});

describe('SigninPageComponent with session expiry context', () => {
  const USER = {
    id: 2,
    login: 'user.kink',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    lastLoginAt: null,
    hasAcceptedCurrentTerms: true,
  };

  const setup = async (
    query: Record<string, string>,
  ): Promise<{
    fixture: ComponentFixture<SigninPageComponent>;
    router: Router;
    termsModal: { handlePostLoginTerms: jest.Mock };
  }> => {
    const termsModal = {
      handlePostLoginTerms: jest.fn((_accepted: boolean, onAccepted: () => void) => onAccepted()),
    };
    await TestBed.configureTestingModule({
      imports: [SigninPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
        },
        { provide: TermsAcceptanceModalService, useValue: termsModal },
        {
          provide: ChecklistAutosaveService,
          useValue: { syncOnSessionStarted: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: UserProfileStateService,
          useValue: { prefetchOnLoginAsync: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(SigninPageComponent);
    fixture.detectChanges();
    return { fixture, router: TestBed.inject(Router), termsModal };
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: /signin?reason=expired.
  // Objetivo: mostrar o diabinho dormindo (pose sleepy) com título e mensagem de sessão expirada.
  it('should show the sleepy mascot when reason=expired', async () => {
    const { fixture } = await setup({ reason: 'expired' });
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="signin-session-expired"]')).not.toBeNull();
    expect(el.querySelector('app-mascot [data-pose]')?.getAttribute('data-pose')).toBe('sleepy');
  });

  // Cenário: /signin sem reason.
  // Objetivo: não exibir o bloco de sessão expirada.
  it('should not show the expired block without reason', async () => {
    const { fixture } = await setup({});

    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="signin-session-expired"]',
      ),
    ).toBeNull();
  });

  // Cenário: login com returnUrl válido e reason=expired.
  // Objetivo: navegar ao returnUrl com replaceUrl e limpar o aviso de sessão expirada.
  it('should navigate to the sanitized returnUrl with replaceUrl and clear sessionExpired after login', async () => {
    const { fixture, router } = await setup({ returnUrl: '/profile?tab=1', reason: 'expired' });
    const navigateByUrl = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const network = TestBed.inject(NetworkStatusService);
    network.markSessionExpired();
    jest.spyOn(TestBed.inject(AuthService), 'login').mockReturnValue(of(USER));

    (
      fixture.componentInstance as unknown as {
        handleLogin: (p: { loginOrEmail: string; password: string }) => void;
      }
    ).handleLogin({ loginOrEmail: 'user.kink', password: 'x' });

    expect(navigateByUrl).toHaveBeenCalledWith('/profile?tab=1', { replaceUrl: true });
    expect(network.sessionExpired()).toBe(false);
  });

  // Cenário: returnUrl malicioso.
  // Objetivo: ignorar e cair no dashboard.
  it('should fall back to the dashboard when returnUrl is unsafe', async () => {
    const { fixture, router } = await setup({ returnUrl: '//evil.com' });
    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const navigateByUrl = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    jest.spyOn(TestBed.inject(AuthService), 'login').mockReturnValue(of(USER));

    (
      fixture.componentInstance as unknown as {
        handleLogin: (p: { loginOrEmail: string; password: string }) => void;
      }
    ).handleLogin({ loginOrEmail: 'user.kink', password: 'x' });

    expect(navigate).toHaveBeenCalledWith(['/dashboard']);
    expect(navigateByUrl).not.toHaveBeenCalled();
  });
});
