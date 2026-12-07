import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { API_BASE_URL } from '../../services/base-data.service';
import {
  MICROSOFT_IDENTITY_ENABLED,
  MICROSOFT_NAVIGATION_HANDLER,
  MicrosoftIdentityClient,
} from './microsoft-identity.client';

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
    expect(btn?.querySelectorAll('svg rect')).toHaveLength(4);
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
});
