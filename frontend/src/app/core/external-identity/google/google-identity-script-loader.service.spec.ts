import { TestBed } from '@angular/core/testing';
import {
  GOOGLE_IDENTITY_SCRIPT_TIMEOUT_MS,
  GOOGLE_IDENTITY_SCRIPT_URL,
  GoogleIdentityScriptLoader,
} from './google-identity-script-loader.service';
import { GoogleIdentityNamespace, WindowWithGoogleIdentity } from './google-identity.types';

function scripts(): HTMLScriptElement[] {
  return Array.from(
    document.head.querySelectorAll<HTMLScriptElement>(
      `script[src="${GOOGLE_IDENTITY_SCRIPT_URL}"]`,
    ),
  );
}

function fakeGoogle(): GoogleIdentityNamespace {
  return {
    accounts: { id: { initialize: jest.fn(), renderButton: jest.fn(), cancel: jest.fn() } },
  };
}

describe('GoogleIdentityScriptLoader', () => {
  let loader: GoogleIdentityScriptLoader;

  beforeEach(() => {
    jest.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [{ provide: GOOGLE_IDENTITY_SCRIPT_TIMEOUT_MS, useValue: 500 }],
    });
    loader = TestBed.inject(GoogleIdentityScriptLoader);
  });

  afterEach(() => {
    jest.useRealTimers();
    scripts().forEach((s) => s.remove());
    delete (window as Window & WindowWithGoogleIdentity).google;
  });

  it('should inject the GIS script only once and resolve concurrent callers', async () => {
    const first = loader.load();
    const second = loader.load();

    expect(scripts()).toHaveLength(1);
    expect(scripts()[0].async).toBe(true);

    const google = fakeGoogle();
    (window as Window & WindowWithGoogleIdentity).google = google;
    scripts()[0].onload?.(new Event('load'));

    await expect(first).resolves.toBe(google);
    await expect(second).resolves.toBe(google);
    await expect(loader.load()).resolves.toBe(google);
    expect(scripts()).toHaveLength(1);
  });

  it('should reject on timeout and allow a later retry', async () => {
    const attempt = loader.load();
    jest.advanceTimersByTime(500);

    await expect(attempt).rejects.toThrow('timed out');
    expect(scripts()).toHaveLength(0);

    void loader.load().catch(() => undefined);
    expect(scripts()).toHaveLength(1);
  });

  it('should reject when the script fails to load', async () => {
    const attempt = loader.load();
    scripts()[0].onerror?.(new Event('error'));

    await expect(attempt).rejects.toThrow('failed to load');
  });

  it('should reject when the script loads without exposing google.accounts.id', async () => {
    const attempt = loader.load();
    scripts()[0].onload?.(new Event('load'));

    await expect(attempt).rejects.toThrow('did not initialize');
  });
});
