import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../services/base-data.service';
import { GoogleIdentityScriptLoader } from './google-identity-script-loader.service';
import {
  GOOGLE_IDENTITY_CLIENT_ID,
  GOOGLE_IDENTITY_ENABLED,
  GoogleIdentityClient,
  toGoogleLocale,
} from './google-identity.client';
import { GoogleIdConfiguration, GoogleIdentityNamespace } from './google-identity.types';

describe('GoogleIdentityClient', () => {
  let google: {
    accounts: { id: { initialize: jest.Mock; renderButton: jest.Mock; cancel: jest.Mock } };
  };
  let loader: { load: jest.Mock };

  function create(
    clientId: string,
    enabled = true,
    apiBaseUrl = 'https://api.example.test',
  ): GoogleIdentityClient {
    TestBed.configureTestingModule({
      providers: [
        { provide: GOOGLE_IDENTITY_ENABLED, useValue: enabled },
        { provide: GOOGLE_IDENTITY_CLIENT_ID, useValue: clientId },
        { provide: API_BASE_URL, useValue: apiBaseUrl },
        { provide: GoogleIdentityScriptLoader, useValue: loader },
      ],
    });
    return TestBed.inject(GoogleIdentityClient);
  }

  beforeEach(() => {
    google = {
      accounts: { id: { initialize: jest.fn(), renderButton: jest.fn(), cancel: jest.fn() } },
    };
    loader = { load: jest.fn(() => Promise.resolve(google as unknown as GoogleIdentityNamespace)) };
  });

  it('should be disabled without client id and never load the script', async () => {
    const client = create('  ');

    expect(client.isEnabled()).toBe(false);
    await expect(
      client.renderButton(
        document.createElement('div'),
        { mode: 'signin', locale: 'en-US' },
        jest.fn(),
      ),
    ).rejects.toThrow();
    expect(loader.load).not.toHaveBeenCalled();
  });

  it('should be disabled when enabled flag is false even with a valid client id', async () => {
    const client = create('client.apps.googleusercontent.com', false);

    expect(client.isEnabled()).toBe(false);
    await expect(
      client.renderButton(
        document.createElement('div'),
        { mode: 'signin', locale: 'en-US' },
        jest.fn(),
      ),
    ).rejects.toThrow();
    expect(loader.load).not.toHaveBeenCalled();
  });

  it('should initialize GIS in popup + FedCM mode and render a generic medium button', async () => {
    const client = create('client.apps.googleusercontent.com');
    const host = document.createElement('div');

    await client.renderButton(host, { mode: 'signup', locale: 'pt-BR', width: 280 }, jest.fn());

    const config = google.accounts.id.initialize.mock.calls[0][0] as GoogleIdConfiguration;
    expect(config.client_id).toBe('client.apps.googleusercontent.com');
    expect(config.ux_mode).toBe('popup');
    expect(config.use_fedcm_for_button).toBe(true);
    expect(config.auto_select).toBe(false);
    expect(config.context).toBe('signup');
    expect(google.accounts.id.renderButton).toHaveBeenCalledWith(
      host,
      expect.objectContaining({
        text: 'continue_with',
        size: 'medium',
        locale: 'pt-BR',
        width: 280,
        theme: 'outline',
        shape: 'rectangular',
        logo_alignment: 'center',
      }),
    );
  });

  it('should render filled_black theme when dark UI theme is requested', async () => {
    const client = create('client.apps.googleusercontent.com');
    const host = document.createElement('div');

    await client.renderButton(
      host,
      { mode: 'signin', locale: 'en-US', theme: 'dark', width: 320 },
      jest.fn(),
    );

    expect(google.accounts.id.renderButton).toHaveBeenCalledWith(
      host,
      expect.objectContaining({
        theme: 'filled_black',
        size: 'medium',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width: 320,
      }),
    );
  });

  it('should forward only non-empty credentials to the callback', async () => {
    const client = create('client-id');
    const onIdToken = jest.fn();
    await client.renderButton(
      document.createElement('div'),
      { mode: 'reauth', locale: 'es-ES' },
      onIdToken,
    );
    const config = google.accounts.id.initialize.mock.calls[0][0] as GoogleIdConfiguration;

    config.callback!({ credential: '' });
    config.callback!({});
    config.callback!({ credential: 'id.token.value' });

    expect(onIdToken).toHaveBeenCalledTimes(1);
    expect(onIdToken).toHaveBeenCalledWith('id.token.value');
    expect(google.accounts.id.renderButton.mock.calls[0][1]).toEqual(
      expect.objectContaining({ text: 'continue_with', size: 'medium', locale: 'es' }),
    );
  });

  it('should map UI cultures to Google locales', () => {
    expect(toGoogleLocale('pt-BR')).toBe('pt-BR');
    expect(toGoogleLocale('es-ES')).toBe('es');
    expect(toGoogleLocale('en-US')).toBe('en');
  });

  it('should not initialize or render GIS when signal is aborted while loading', async () => {
    let resolveLoad!: (ns: GoogleIdentityNamespace) => void;
    loader.load.mockReturnValue(
      new Promise<GoogleIdentityNamespace>((resolve) => {
        resolveLoad = resolve;
      }),
    );
    const client = create('client-id');
    const controller = new AbortController();

    const pending = client.renderButton(
      document.createElement('div'),
      { mode: 'signin', locale: 'en-US', signal: controller.signal },
      jest.fn(),
    );
    controller.abort();
    resolveLoad(google as unknown as GoogleIdentityNamespace);
    await pending;

    expect(google.accounts.id.initialize).not.toHaveBeenCalled();
    expect(google.accounts.id.renderButton).not.toHaveBeenCalled();
  });

  it('should initialize GIS in redirect mode with callback URI for signin and signup', async () => {
    const client = create('client.apps.googleusercontent.com', true, 'https://api.example.test/');
    const host = document.createElement('div');

    await client.renderButton(
      host,
      { mode: 'signin', locale: 'pt-BR', uxMode: 'redirect', width: 320 },
      jest.fn(),
    );

    const config = google.accounts.id.initialize.mock.calls[0][0] as GoogleIdConfiguration;
    expect(config.ux_mode).toBe('redirect');
    expect(config.login_uri).toBe('https://api.example.test/api/v1/auth/external/google/callback');
    expect(config.use_fedcm_for_button).toBe(false);
    expect(config.callback).toBeUndefined();
  });

  it('should keep popup mode when link mode requests redirect', async () => {
    const client = create('client.apps.googleusercontent.com');
    const host = document.createElement('div');

    await client.renderButton(
      host,
      { mode: 'link', locale: 'en-US', uxMode: 'redirect' },
      jest.fn(),
    );

    const config = google.accounts.id.initialize.mock.calls[0][0] as GoogleIdConfiguration;
    expect(config.ux_mode).toBe('popup');
    expect(config.use_fedcm_for_button).toBe(true);
    expect(config.login_uri).toBeUndefined();
  });
});
