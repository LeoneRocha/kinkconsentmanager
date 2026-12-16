import { TestBed } from '@angular/core/testing';
import { EXTERNAL_IDENTITY_CLIENTS } from './external-identity-client';
import { ExternalIdentityRegistry } from './external-identity-registry.service';
import { FakeExternalIdentityClient } from './fake-external-identity-client.mock';
import {
  GOOGLE_IDENTITY_CLIENT_ID,
  GOOGLE_IDENTITY_ENABLED,
  GoogleIdentityClient,
} from './google/google-identity.client';
import { provideExternalIdentity, withGoogle } from './provide-external-identity';

describe('ExternalIdentityRegistry', () => {
  function registryWith(...clients: FakeExternalIdentityClient[]): ExternalIdentityRegistry {
    TestBed.configureTestingModule({
      providers: clients.map((client) => ({
        provide: EXTERNAL_IDENTITY_CLIENTS,
        useValue: client,
        multi: true,
      })),
    });
    return TestBed.inject(ExternalIdentityRegistry);
  }

  it('should expose no providers when nothing is registered', () => {
    const registry = registryWith();

    expect(registry.enabledProviders()).toEqual([]);
    expect(registry.get('Google')).toBeUndefined();
  });

  it('should resolve a single enabled client', () => {
    const google = new FakeExternalIdentityClient('Google');
    const registry = registryWith(google);

    expect(registry.enabledProviders()).toEqual(['Google']);
    expect(registry.get('Google')).toBe(google);
  });

  it('should list N clients in order, skipping disabled and duplicate providers', () => {
    const google = new FakeExternalIdentityClient('Google');
    const microsoft = new FakeExternalIdentityClient('Microsoft', false);
    const apple = new FakeExternalIdentityClient('Apple');
    const duplicate = new FakeExternalIdentityClient('Google');
    const registry = registryWith(google, microsoft, apple, duplicate);

    expect(registry.enabledProviders()).toEqual(['Google', 'Apple']);
    expect(registry.get('Microsoft')).toBeUndefined();
    expect(registry.get('Google')).toBe(google);
  });

  it('CanObtainFreshToken_ShouldRequireEnabledClientThatSupportsFreshTokens', () => {
    // Cenário: Microsoft habilitado mas sem MSAL, Google habilitado, Apple desabilitado. Objetivo: só quem emite id_token novo reautentica.
    const google = new FakeExternalIdentityClient('Google');
    const microsoft = new FakeExternalIdentityClient('Microsoft');
    microsoft.freshTokenSupported = false;
    const apple = new FakeExternalIdentityClient('Apple', false);
    const registry = registryWith(google, microsoft, apple);

    expect(registry.canObtainFreshToken('Google')).toBe(true);
    expect(registry.canObtainFreshToken('Microsoft')).toBe(false);
    expect(registry.canObtainFreshToken('Apple')).toBe(false);
  });

  it('provideExternalIdentity(withGoogle()) should register the Google client', () => {
    TestBed.configureTestingModule({
      providers: [
        provideExternalIdentity(withGoogle()),
        { provide: GOOGLE_IDENTITY_ENABLED, useValue: true },
        { provide: GOOGLE_IDENTITY_CLIENT_ID, useValue: 'client-id' },
      ],
    });

    const registry = TestBed.inject(ExternalIdentityRegistry);

    expect(registry.enabledProviders()).toEqual(['Google']);
    expect(registry.get('Google')).toBe(TestBed.inject(GoogleIdentityClient));
  });

  it('withGoogle() without client id should keep Google hidden', () => {
    TestBed.configureTestingModule({
      providers: [
        provideExternalIdentity(withGoogle()),
        { provide: GOOGLE_IDENTITY_ENABLED, useValue: true },
        { provide: GOOGLE_IDENTITY_CLIENT_ID, useValue: '' },
      ],
    });

    expect(TestBed.inject(ExternalIdentityRegistry).enabledProviders()).toEqual([]);
  });

  it('withGoogle() when enabled flag is false should keep Google hidden even with client id', () => {
    TestBed.configureTestingModule({
      providers: [
        provideExternalIdentity(withGoogle()),
        { provide: GOOGLE_IDENTITY_ENABLED, useValue: false },
        { provide: GOOGLE_IDENTITY_CLIENT_ID, useValue: 'client-id' },
      ],
    });

    expect(TestBed.inject(ExternalIdentityRegistry).enabledProviders()).toEqual([]);
  });
});
