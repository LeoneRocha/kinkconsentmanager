import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { EXTERNAL_IDENTITY_CLIENTS } from '../../../../core/external-identity';
import { FakeExternalIdentityClient } from '../../../../core/external-identity/fake-external-identity-client.mock';
import { ExternalReauthFieldComponent } from './external-reauth-field.component';

describe('ExternalReauthFieldComponent', () => {
  let google: FakeExternalIdentityClient;
  let microsoft: FakeExternalIdentityClient;
  let fixture: ComponentFixture<ExternalReauthFieldComponent>;
  let tokens: string[];

  async function render(inputs: Record<string, unknown>): Promise<HTMLElement> {
    fixture = TestBed.createComponent(ExternalReauthFieldComponent);
    fixture.componentRef.setInput('testIdPrefix', 'demo');
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.componentInstance.idToken.subscribe((token) => tokens.push(token));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function query(el: HTMLElement, testId: string): HTMLElement | null {
    return el.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  }

  beforeEach(async () => {
    tokens = [];
    google = new FakeExternalIdentityClient('Google');
    microsoft = new FakeExternalIdentityClient('Microsoft');
    await TestBed.configureTestingModule({
      imports: [ExternalReauthFieldComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: google, multi: true },
        { provide: EXTERNAL_IDENTITY_CLIENTS, useValue: microsoft, multi: true },
      ],
    }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en-US', {
      ui: { authProviderNameGoogle: 'Google', authProviderNameMicrosoft: 'Microsoft' },
      profile: {
        account: {
          delete: {
            externalReauthLabel: 'Confirm with {{provider}}',
            externalReauthHint: 'Sign in again.',
            externalReauthDone: 'Confirmed.',
            externalReauthUnavailable: 'Provider unavailable.',
            externalReauthPopupError: 'Popup failed.',
          },
        },
      },
    });
    TestBed.inject(TranslateService).use('en-US');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('Render_WhenProviderCanReauthenticate_ShouldRenderReauthButtonAndEmitToken', async () => {
    // Cenário: Google disponível. Objetivo: botão em modo reauth e id_token novo emitido ao pai.
    const el = await render({ provider: 'Google' });

    expect(query(el, 'demo-reauth')?.textContent).toContain('Confirm with Google');
    expect(google.renders.at(-1)?.options.mode).toBe('reauth');

    google.emitIdToken('fresh-token');

    expect(tokens).toEqual(['fresh-token']);
  });

  it('Render_WhenDone_ShouldShowConfirmedStateInsteadOfButton', async () => {
    // Cenário: o pai já tem o token. Objetivo: estado confirmado, sem novo botão.
    const el = await render({ provider: 'Google', done: true });

    expect(query(el, 'demo-reauth-done')).not.toBeNull();
    expect(query(el, 'external-sign-in-Google')).toBeNull();
  });

  it('Render_WhenMicrosoftCannotEmitFreshToken_ShouldShowUnavailable', async () => {
    // Cenário: Microsoft sem MSAL. Objetivo: explicar a indisponibilidade e não renderizar botão.
    microsoft.freshTokenSupported = false;

    const el = await render({ provider: 'Microsoft' });

    expect(query(el, 'demo-reauth-unavailable')).not.toBeNull();
    expect(microsoft.renders).toHaveLength(0);
  });

  it('AuthError_WhenPopupFails_ShouldShowLocalizedMessageUntilNextToken', async () => {
    // Cenário: o popup falha e depois o usuário tenta de novo com sucesso. Objetivo: mensagem aparece e some.
    const el = await render({ provider: 'Google' });

    google.emitError();
    fixture.detectChanges();
    expect(query(el, 'demo-reauth-popup-error')?.textContent).toContain('Popup failed.');

    google.emitIdToken('fresh-token');
    fixture.detectChanges();
    expect(query(el, 'demo-reauth-popup-error')).toBeNull();
  });
});
