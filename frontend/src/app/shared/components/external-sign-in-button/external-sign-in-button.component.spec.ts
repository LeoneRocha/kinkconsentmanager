import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { EXTERNAL_IDENTITY_CLIENTS } from '../../../core/external-identity';
import { FakeExternalIdentityClient } from '../../../core/external-identity/fake-external-identity-client.mock';
import { ExternalIdentityProvider, ExternalSignInMode } from '../../../core/models';
import { ThemeService } from '../../../core/services';
import { ExternalSignInButtonComponent } from './external-sign-in-button.component';

@Component({
  imports: [ExternalSignInButtonComponent],
  template: `<app-external-sign-in-button
    [provider]="provider()"
    [mode]="mode()"
    [disabled]="disabled()"
    (idToken)="tokens.push($event)"
    (authError)="errors = errors + 1"
  />`,
})
class HostComponent {
  readonly provider = signal<ExternalIdentityProvider>('Google');
  readonly mode = signal<ExternalSignInMode>('signin');
  readonly disabled = signal(false);
  readonly tokens: string[] = [];
  errors = 0;
}

describe('ExternalSignInButtonComponent', () => {
  let google: FakeExternalIdentityClient;
  let fixture: ComponentFixture<HostComponent>;

  async function render(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    google = new FakeExternalIdentityClient('Google');
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: google, multi: true },
      ],
    }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en-US', {
      ui: {
        authProviderNameGoogle: 'Google',
        authExternalLoading: 'Loading {{provider}}…',
        authExternalUnavailable: 'Provider unavailable.',
        authExternalRetry: 'Try again',
      },
    });
    TestBed.inject(TranslateService).use('en-US');
  });

  it('should render the provider button with mode and locale and emit the id_token', async () => {
    const el = await render();

    expect(el.querySelector('[data-testid="external-sign-in-Google"]')).not.toBeNull();
    expect(google.renders).toHaveLength(1);
    const themeService = TestBed.inject(ThemeService);
    const expectedTheme = themeService.isDark() ? 'dark' : 'light';
    expect(google.renders[0].options).toEqual(
      expect.objectContaining({ mode: 'signin', locale: 'en-US', theme: expectedTheme }),
    );

    themeService.setTheme(themeService.isDark() ? 'light' : 'dark-red');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(google.renders).toHaveLength(2);
    expect(google.renders[1].options.theme).toBe(themeService.isDark() ? 'dark' : 'light');

    google.emitIdToken('id-token-1');

    expect(fixture.componentInstance.tokens).toEqual(['id-token-1']);
  });

  it('AuthError_WhenProviderReportsFailure_ShouldEmitAuthErrorOutput', async () => {
    // Cenário: o provedor falha após o clique (ex.: popup). Objetivo: o botão expõe o erro ao componente pai.
    await render();

    google.emitError();

    expect(fixture.componentInstance.errors).toBe(1);
    expect(fixture.componentInstance.tokens).toEqual([]);
  });

  it('should render nothing when the provider is disabled', async () => {
    google.setEnabled(false);
    const el = await render();

    expect(el.querySelector('[data-testid="external-sign-in-Google"]')).toBeNull();
    expect(google.renders).toHaveLength(0);
  });

  it('should not emit while disabled', async () => {
    await render();
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    google.emitIdToken('ignored');

    expect(fixture.componentInstance.tokens).toEqual([]);
  });

  it('should show the error state with retry when rendering fails', async () => {
    google.failRender = true;
    const el = await render();

    expect(el.textContent).toContain('Provider unavailable.');
    google.failRender = false;
    el.querySelector<HTMLButtonElement>('[data-testid="external-sign-in-retry"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(google.renders).toHaveLength(1);
    expect(el.textContent).not.toContain('Provider unavailable.');
  });

  it('should dispose the client on destroy', async () => {
    await render();
    fixture.destroy();

    expect(google.disposeCount).toBe(1);
  });

  it('should set inert when disabled and clear host before retry', async () => {
    const el = await render();
    const host = el.querySelector<HTMLElement>('.external-sign-in__host')!;
    host.appendChild(document.createElement('span'));

    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    expect(host.hasAttribute('inert')).toBe(true);

    google.failRender = true;
    const retrySpy = jest.spyOn(host, 'replaceChildren');
    (fixture.debugElement.children[0].componentInstance as { retry(): void }).retry();
    await fixture.whenStable();

    expect(retrySpy).toHaveBeenCalled();
  });

  it('should abort pending render on destroy without marking ready', async () => {
    let resolveRender!: () => void;
    let capturedSignal: AbortSignal | undefined;
    jest.spyOn(google, 'renderButton').mockImplementation((_host, opts) => {
      capturedSignal = opts.signal;
      return new Promise<void>((resolve) => {
        resolveRender = resolve;
      });
    });

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(capturedSignal?.aborted).toBe(false);
    fixture.destroy();
    expect(capturedSignal?.aborted).toBe(true);

    resolveRender();
    await Promise.resolve();
    expect(google.disposeCount).toBe(1);
  });
});
