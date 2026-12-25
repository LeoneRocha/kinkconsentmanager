import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { API_BASE_URL } from '../../services/base-data.service';
import {
  MICROSOFT_IDENTITY_ENABLED,
  MICROSOFT_NAVIGATION_HANDLER,
  MicrosoftIdentityClient,
} from './microsoft-identity.client';
import {
  MICROSOFT_MSAL_CLIENT_FACTORY,
  MICROSOFT_MSAL_CONFIG,
  MicrosoftMsalConfig,
} from './microsoft-msal-link.client';
import { createFakeMsalFactory, FakeMsalPublicClient } from './microsoft-msal.mock';

describe('MicrosoftIdentityClient', () => {
  afterEach(() => jest.restoreAllMocks());

  function configure(
    enabled: boolean,
    apiBaseUrl = 'https://api.example.com',
    navigateSpy: jest.Mock = jest.fn(),
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'pt-BR' }),
        { provide: MICROSOFT_IDENTITY_ENABLED, useValue: enabled },
        { provide: API_BASE_URL, useValue: apiBaseUrl },
        { provide: MICROSOFT_NAVIGATION_HANDLER, useValue: navigateSpy },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: { authExternalContinueWithMicrosoft: 'Continuar com Microsoft' },
    });
    translate.use('pt-BR');
    return { client: TestBed.inject(MicrosoftIdentityClient), navigateSpy };
  }

  it('should be disabled when flag is false or apiBaseUrl is empty', () => {
    expect(configure(false).client.isEnabled()).toBe(false);
    TestBed.resetTestingModule();
    expect(configure(true, '').client.isEnabled()).toBe(false);
  });

  it('should render the neutral Microsoft 4-square button and navigate to challenge on click', async () => {
    const navigateSpy = jest.fn();
    const { client } = configure(true, 'https://api.example.com/', navigateSpy);
    const doc = TestBed.inject(DOCUMENT);

    const host = doc.createElement('div');
    await client.renderButton(host, { mode: 'signin', locale: 'pt-BR', theme: 'light' }, jest.fn());

    const btn = host.querySelector<HTMLButtonElement>('[data-testid="microsoft-sign-in-button"]');
    expect(btn).not.toBeNull();
    expect(btn?.textContent).toContain('Continuar com Microsoft');
    const logo = btn?.querySelector('img');
    expect(logo?.getAttribute('src')).toBe('/assets/icons/microsoft-logo.svg');
    expect(logo?.getAttribute('alt')).toBe('');
    expect(btn?.getAttribute('title')).toBe('Continuar com Microsoft');

    btn?.click();
    expect(navigateSpy).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/auth/external/microsoft/challenge',
    );
  });

  it('should render dark theme neutral styling when theme is dark', async () => {
    const { client } = configure(true);
    const doc = TestBed.inject(DOCUMENT);
    const host = doc.createElement('div');

    await client.renderButton(host, { mode: 'signin', locale: 'pt-BR', theme: 'dark' }, jest.fn());

    const btn = host.querySelector<HTMLButtonElement>('[data-testid="microsoft-sign-in-button"]');
    expect(btn?.style.backgroundColor).toBe('rgb(47, 47, 47)');
    expect(btn?.style.color).toBe('rgb(255, 255, 255)');
  });

  describe('MSAL (link and reauth modes)', () => {
    function configureMsal(msalEnabled: boolean, navigateSpy: jest.Mock = jest.fn()) {
      const fake = new FakeMsalPublicClient();
      const factory = createFakeMsalFactory(fake);
      const msalConfig: MicrosoftMsalConfig = {
        enabled: msalEnabled,
        clientId: '11111111-2222-3333-4444-555555555555',
        authority: 'https://login.microsoftonline.com/common',
        redirectPath: '/msal-redirect.html',
      };
      TestBed.configureTestingModule({
        providers: [
          provideTranslateService({ lang: 'pt-BR', fallbackLang: 'pt-BR' }),
          { provide: MICROSOFT_IDENTITY_ENABLED, useValue: true },
          { provide: API_BASE_URL, useValue: 'https://api.example.com' },
          { provide: MICROSOFT_NAVIGATION_HANDLER, useValue: navigateSpy },
          { provide: MICROSOFT_MSAL_CONFIG, useValue: msalConfig },
          { provide: MICROSOFT_MSAL_CLIENT_FACTORY, useValue: factory.load },
        ],
      });
      return { client: TestBed.inject(MicrosoftIdentityClient), fake, navigateSpy };
    }

    async function renderIn(
      client: MicrosoftIdentityClient,
      mode: 'link' | 'signin' | 'reauth',
      callback: jest.Mock,
    ): Promise<HTMLButtonElement | null> {
      const host = TestBed.inject(DOCUMENT).createElement('div');
      await client.renderButton(host, { mode, locale: 'pt-BR' }, callback);
      return host.querySelector<HTMLButtonElement>('[data-testid="microsoft-sign-in-button"]');
    }

    async function flush(): Promise<void> {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    it('LinkMode_WhenMsalDisabled_ShouldNotRenderButton', async () => {
      // Cenário: modo link com MSAL desligado. Objetivo: falhar sem desenhar botão nem navegar.
      const { client, navigateSpy } = configureMsal(false);
      const host = TestBed.inject(DOCUMENT).createElement('div');

      await expect(
        client.renderButton(host, { mode: 'link', locale: 'pt-BR' }, jest.fn()),
      ).rejects.toThrow();

      expect(host.children).toHaveLength(0);
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('LinkMode_WhenMsalEnabled_ShouldDeliverIdTokenToCallback', async () => {
      // Cenário: clique no botão de vínculo com MSAL ligado. Objetivo: callback recebe o id_token novo.
      const { client, fake, navigateSpy } = configureMsal(true);
      const callback = jest.fn();

      const btn = await renderIn(client, 'link', callback);
      btn?.click();
      await flush();

      expect(callback).toHaveBeenCalledWith('msal-id-token');
      expect(fake.loginRequests[0]).toEqual({
        scopes: ['openid'],
        prompt: 'select_account',
        redirectUri: `${window.location.origin}/msal-redirect.html`,
      });
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('ReauthMode_WhenMsalEnabled_ShouldDeliverFreshIdToken', async () => {
      // Cenário: reautenticação com MSAL ligado. Objetivo: mesmo caminho genérico do vínculo.
      const { client } = configureMsal(true);
      const callback = jest.fn();

      (await renderIn(client, 'reauth', callback))?.click();
      await flush();

      expect(callback).toHaveBeenCalledWith('msal-id-token');
    });

    it('LinkMode_WhenPopupClosedByUser_ShouldNotCallCallbackAndShouldNotThrow', async () => {
      // Cenário: usuário fecha o popup. Objetivo: sem callback e sem exceção não tratada.
      const { client, fake } = configureMsal(true);
      fake.failWithCode = 'user_cancelled';
      const callback = jest.fn();

      (await renderIn(client, 'link', callback))?.click();
      await flush();

      expect(callback).not.toHaveBeenCalled();
    });

    it('LinkMode_ShouldLabelTheButtonWithLinkProvider', async () => {
      // Cenário: modo link com MSAL ligado. Objetivo: o botão diz "Vincular Microsoft", não "Continuar com Microsoft".
      const { client } = configureMsal(true);
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('pt-BR', {
        ui: {
          authExternalContinueWithMicrosoft: 'Continuar com Microsoft',
          authProviderNameMicrosoft: 'Microsoft',
        },
        profile: { account: { linkedAccounts: { link: 'Vincular {{provider}}' } } },
      });
      translate.use('pt-BR');

      const btn = await renderIn(client, 'link', jest.fn());

      expect(btn?.textContent).toContain('Vincular Microsoft');
      expect(btn?.textContent).not.toContain('Continuar com Microsoft');
      expect(btn?.getAttribute('aria-label')).toBe('Vincular Microsoft');
    });

    it('LinkMode_WhenPopupFailsUnexpectedly_ShouldReportErrorToOnErrorCallback', async () => {
      // Cenário: o popup falha por motivo que não é cancelamento. Objetivo: onError é chamado e o callback do token não.
      const { client, fake } = configureMsal(true);
      fake.failWithCode = 'popup_window_error';
      const callback = jest.fn();
      const onError = jest.fn();
      const host = TestBed.inject(DOCUMENT).createElement('div');

      await client.renderButton(host, { mode: 'link', locale: 'pt-BR', onError }, callback);
      host.querySelector<HTMLButtonElement>('[data-testid="microsoft-sign-in-button"]')?.click();
      await flush();

      expect(onError).toHaveBeenCalledTimes(1);
      expect(callback).not.toHaveBeenCalled();
    });

    it('LinkMode_WhenPopupClosedByUser_ShouldNotCallOnError', async () => {
      // Cenário: cancelamento do usuário. Objetivo: não é erro, então onError não é chamado.
      const { client, fake } = configureMsal(true);
      fake.failWithCode = 'user_cancelled';
      const onError = jest.fn();
      const host = TestBed.inject(DOCUMENT).createElement('div');

      await client.renderButton(host, { mode: 'link', locale: 'pt-BR', onError }, jest.fn());
      host.querySelector<HTMLButtonElement>('[data-testid="microsoft-sign-in-button"]')?.click();
      await flush();

      expect(onError).not.toHaveBeenCalled();
    });

    it.each([
      [true, true],
      [false, false],
    ])('SupportsFreshToken_WhenMsalEnabledIs%s_ShouldBe%s', (msal, expected) => {
      // Cenário: reautenticação depende do MSAL. Objetivo: refletir a flag no registry.
      const { client } = configureMsal(msal);

      expect(client.supportsFreshToken()).toBe(expected);
    });

    it('LoginMode_ShouldKeepRedirectChallengeBehavior', async () => {
      // Cenário: modo signin com MSAL ligado. Objetivo: login continua pelo redirect no backend.
      const { client, fake, navigateSpy } = configureMsal(true);
      const callback = jest.fn();

      (await renderIn(client, 'signin', callback))?.click();
      await flush();

      expect(navigateSpy).toHaveBeenCalledWith(
        'https://api.example.com/api/v1/auth/external/microsoft/challenge',
      );
      expect(fake.loginRequests).toHaveLength(0);
      expect(callback).not.toHaveBeenCalled();
    });
  });
});
