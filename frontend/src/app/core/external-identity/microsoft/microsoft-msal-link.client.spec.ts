import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import {
  MICROSOFT_MSAL_CLIENT_FACTORY,
  MICROSOFT_MSAL_CONFIG,
  MicrosoftMsalConfig,
  MicrosoftMsalLinkClient,
} from './microsoft-msal-link.client';
import { createFakeMsalFactory, FakeMsalPublicClient } from './microsoft-msal.mock';
import { environment } from '../../../../environments/environment';

describe('MicrosoftMsalLinkClient', () => {
  const baseConfig: MicrosoftMsalConfig = {
    enabled: true,
    clientId: '11111111-2222-3333-4444-555555555555',
    authority: 'https://login.microsoftonline.com/common',
    redirectPath: '/msal-redirect.html',
  };

  afterEach(() => jest.restoreAllMocks());

  function create(config: MicrosoftMsalConfig = baseConfig) {
    const fake = new FakeMsalPublicClient();
    const factory = createFakeMsalFactory(fake);
    TestBed.configureTestingModule({
      providers: [
        { provide: MICROSOFT_MSAL_CONFIG, useValue: config },
        { provide: MICROSOFT_MSAL_CLIENT_FACTORY, useValue: factory.load },
      ],
    });
    return { client: TestBed.inject(MicrosoftMsalLinkClient), fake, factory };
  }

  it('Flags_ShouldStartDisabledByDefault', () => {
    // Cenário: ambiente padrão do repositório. Objetivo: tudo desligado por padrão.
    expect(environment.externalIdentity.multipleLinks.enabled).toBe(false);
    expect(environment.externalIdentity.microsoft.msal.enabled).toBe(false);
    expect(environment.externalIdentity.microsoft.msal.clientId).toBe('');
  });

  it('IsEnabled_WhenDisabledOrWithoutClientId_ShouldBeFalse', () => {
    // Cenário: flag desligada ou clientId vazio. Objetivo: cliente inativo.
    expect(create({ ...baseConfig, enabled: false }).client.isEnabled()).toBe(false);
    TestBed.resetTestingModule();
    expect(create({ ...baseConfig, clientId: ' ' }).client.isEnabled()).toBe(false);
  });

  it('AcquireIdToken_WhenDisabled_ShouldRejectWithoutLoadingMsal', async () => {
    // Cenário: chamada com MSAL desligado. Objetivo: erro e nenhuma instância criada.
    const { client, fake } = create({ ...baseConfig, enabled: false });

    await expect(client.acquireIdToken()).rejects.toThrow();
    expect(fake.initializeCount).toBe(0);
  });

  it('AcquireIdToken_ShouldUseMemoryCacheAndPopupWithSelectAccount', async () => {
    // Cenário: popup bem-sucedido. Objetivo: cache em memória, escopo openid, prompt select_account.
    const { client, fake, factory } = create();

    const token = await client.acquireIdToken();

    expect(token).toBe('msal-id-token');
    expect(fake.initializeCount).toBe(1);
    const redirectUri = `${TestBed.inject(DOCUMENT).defaultView?.location.origin}/msal-redirect.html`;
    expect(factory.configurations[0]).toEqual({
      auth: { clientId: baseConfig.clientId, authority: baseConfig.authority, redirectUri },
      cache: { cacheLocation: 'memory' },
    });
    expect(fake.loginRequests[0]).toEqual({
      scopes: ['openid'],
      prompt: 'select_account',
      redirectUri,
    });
  });

  it('AcquireIdToken_WhenPopupCancelled_ShouldReturnNullWithoutThrowing', async () => {
    // Cenário: user_cancelled. Objetivo: devolve null.
    const { client, fake } = create();
    fake.failWithCode = 'user_cancelled';

    await expect(client.acquireIdToken()).resolves.toBeNull();
  });

  it('AcquireIdToken_WhenOtherErrorOccurs_ShouldPropagate', async () => {
    // Cenário: erro inesperado do MSAL. Objetivo: não é engolido pelo cliente.
    const { client, fake } = create();
    fake.failWithCode = 'network_error';

    await expect(client.acquireIdToken()).rejects.toThrow('network_error');
  });

  it('IdToken_ShouldNeverBeStoredInAnyStorage', async () => {
    // Cenário: token obtido. Objetivo: nada gravado em local/sessionStorage.
    const { client } = create();
    localStorage.clear();
    sessionStorage.clear();
    const setLocal = jest.spyOn(Storage.prototype, 'setItem');

    await client.acquireIdToken();

    expect(setLocal).not.toHaveBeenCalled();
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });
});
