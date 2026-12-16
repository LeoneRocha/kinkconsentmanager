import { DOCUMENT } from '@angular/common';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { API_BASE_URL } from '../../services/base-data.service';
import { I18nService } from '../../services/i18n.service';
import { ExternalButtonOptions, ExternalIdentityClient } from '../external-identity-client';
import { MicrosoftMsalLinkClient } from './microsoft-msal-link.client';

/** Flag explícita para habilitar/desabilitar o botão e o fluxo Microsoft na UI. */
export const MICROSOFT_IDENTITY_ENABLED = new InjectionToken<boolean>(
  'MICROSOFT_IDENTITY_ENABLED',
  {
    providedIn: 'root',
    factory: () => environment.externalIdentity.microsoft.enabled === true,
  },
);

/** Função de redirecionamento do navegador (injetável para testes determinísticos). */
export const MICROSOFT_NAVIGATION_HANDLER = new InjectionToken<(url: string) => void>(
  'MICROSOFT_NAVIGATION_HANDLER',
  {
    providedIn: 'root',
    factory: () => {
      const doc = inject(DOCUMENT);
      return (url: string) => doc.defaultView?.location?.assign(url);
    },
  },
);

const SVG_NS = 'http://www.w3.org/2000/svg';

const MICROSOFT_SQUARES: ReadonlyArray<{ x: string; y: string; fill: string }> = [
  { x: '1', y: '1', fill: '#F25022' },
  { x: '11', y: '1', fill: '#7FBA00' },
  { x: '1', y: '11', fill: '#00A4EF' },
  { x: '11', y: '11', fill: '#FFB900' },
];

/** Remove barras finais sem regex para evitar backtracking superlinear. */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === '/') {
    end--;
  }
  return end === value.length ? value : value.slice(0, end);
}

/**
 * Implementação Microsoft OIDC via backend (`Authorization Code + PKCE`):
 * renderiza o botão neutro oficial (4 quadrados + "Continuar com Microsoft") e redireciona
 * para o endpoint de challenge da API, que devolve o `#ext_code` descartável para `/signin`.
 *
 * Nos modos `link` e `reauth`, com `msal.enabled`, o clique abre o popup do MSAL e entrega um `id_token`
 * novo ao callback (o login continua intacto). Sem MSAL, o modo `link` não renderiza o botão.
 */
@Injectable({ providedIn: 'root' })
export class MicrosoftIdentityClient implements ExternalIdentityClient {
  readonly provider = 'Microsoft' as const;

  private readonly enabled = inject(MICROSOFT_IDENTITY_ENABLED) === true;
  private readonly apiBaseUrl = trimTrailingSlashes(
    (inject(API_BASE_URL, { optional: true }) ?? '').trim(),
  );
  private readonly i18n = inject(I18nService);
  private readonly document = inject(DOCUMENT);
  private readonly navigateTo = inject(MICROSOFT_NAVIGATION_HANDLER);
  private readonly msal = inject(MicrosoftMsalLinkClient);

  private activeButton: HTMLButtonElement | null = null;
  private activeHandler: (() => void) | null = null;
  private msalPending = false;

  isEnabled(): boolean {
    return this.enabled && this.apiBaseUrl.length > 0;
  }

  /** O `id_token` novo (vínculo/reautenticação) só é obtido via MSAL; sem ele não há como reautenticar. */
  supportsFreshToken(): boolean {
    return this.msal.isEnabled();
  }

  async renderButton(
    host: HTMLElement,
    options: ExternalButtonOptions,
    onIdToken: (idToken: string) => void,
  ): Promise<void> {
    if (!this.isEnabled()) {
      throw new Error('Microsoft sign-in is not configured.');
    }

    const usesMsal =
      (options.mode === 'link' || options.mode === 'reauth') && this.msal.isEnabled();
    if (options.mode === 'link' && !usesMsal) {
      throw new Error('Microsoft account linking is not configured.');
    }

    if (options.signal?.aborted) {
      return;
    }

    this.dispose();

    const doc = host.ownerDocument ?? this.document;
    const labelText =
      options.mode === 'link'
        ? this.i18n.translateProfile('account.linkedAccounts.link', {
            provider: this.i18n.translateUi('authProviderNameMicrosoft'),
          })
        : this.i18n.translateUi('authExternalContinueWithMicrosoft');
    const isDark = options.theme === 'dark';

    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset['testid'] = 'microsoft-sign-in-button';
    button.setAttribute('aria-label', labelText);
    button.setAttribute('title', labelText);
    button.style.display = 'inline-flex';
    button.style.alignItems = 'center';
    button.style.justifyContent = 'center';
    button.style.gap = '12px';
    button.style.height = '40px';
    button.style.width = options.width ? `${options.width}px` : '100%';
    button.style.maxWidth = '100%';
    button.style.padding = '0 12px';
    button.style.borderRadius = '4px';
    button.style.border = '1px solid #8c8c8c';
    button.style.backgroundColor = isDark ? '#2f2f2f' : '#ffffff';
    button.style.color = isDark ? '#ffffff' : '#5e5e5e';
    button.style.fontFamily = "'Segoe UI', Roboto, Arial, sans-serif";
    button.style.fontSize = '14px';
    button.style.fontWeight = '600';
    button.style.lineHeight = '1';
    button.style.cursor = 'pointer';
    button.style.boxSizing = 'border-box';

    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('viewBox', '0 0 21 21');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.flexShrink = '0';

    for (const square of MICROSOFT_SQUARES) {
      const rect = doc.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', square.x);
      rect.setAttribute('y', square.y);
      rect.setAttribute('width', '9');
      rect.setAttribute('height', '9');
      rect.setAttribute('fill', square.fill);
      svg.appendChild(rect);
    }

    const span = doc.createElement('span');
    span.textContent = labelText;

    button.appendChild(svg);
    button.appendChild(span);

    const onClick = (): void => {
      if (usesMsal) {
        this.acquireWithMsal(onIdToken).catch((error: unknown) => options.onError?.(error));
        return;
      }
      this.startChallenge();
    };
    button.addEventListener('click', onClick);
    this.activeButton = button;
    this.activeHandler = onClick;

    host.appendChild(button);
  }

  /** Abre o popup do MSAL e entrega o `id_token`; cancelamento do popup não chama o callback. */
  private async acquireWithMsal(onIdToken: (idToken: string) => void): Promise<void> {
    if (this.msalPending) {
      return;
    }
    this.msalPending = true;
    try {
      const idToken = await this.msal.acquireIdToken();
      if (idToken) {
        onIdToken(idToken);
      }
    } finally {
      this.msalPending = false;
    }
  }

  /** Inicia o redirecionamento server-side OIDC para o endpoint challenge da API. */
  startChallenge(): void {
    if (!this.isEnabled()) {
      return;
    }
    const challengeUrl = `${this.apiBaseUrl}/api/v1/auth/external/microsoft/challenge`;
    this.navigateTo(challengeUrl);
  }

  dispose(): void {
    if (this.activeButton && this.activeHandler) {
      this.activeButton.removeEventListener('click', this.activeHandler);
    }
    this.activeButton = null;
    this.activeHandler = null;
  }
}
