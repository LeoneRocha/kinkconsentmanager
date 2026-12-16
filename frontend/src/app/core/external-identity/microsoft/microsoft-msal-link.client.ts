import { DOCUMENT } from '@angular/common';
import { inject, Injectable, InjectionToken } from '@angular/core';
import type { AuthenticationResult, Configuration } from '@azure/msal-browser';
import { environment } from '../../../../environments/environment';

/** Configuração do MSAL (popup) para vincular/reautenticar com Microsoft. */
export interface MicrosoftMsalConfig {
  readonly enabled: boolean;
  readonly clientId: string;
  readonly authority: string;
  readonly redirectPath: string;
}

export const MICROSOFT_MSAL_CONFIG = new InjectionToken<MicrosoftMsalConfig>(
  'MICROSOFT_MSAL_CONFIG',
  {
    providedIn: 'root',
    factory: () => environment.externalIdentity.microsoft.msal,
  },
);

/** Superfície mínima do `PublicClientApplication` usada aqui (facilita o mock nos testes). */
export interface MsalPublicClient {
  initialize(): Promise<void>;
  loginPopup(request: {
    scopes: string[];
    prompt: string;
    redirectUri: string;
  }): Promise<AuthenticationResult>;
}

export type MsalPublicClientFactory = (configuration: Configuration) => MsalPublicClient;

/** Carrega o `@azure/msal-browser` sob demanda (chunk lazy): só é baixado no clique. */
export const MICROSOFT_MSAL_CLIENT_FACTORY = new InjectionToken<
  () => Promise<MsalPublicClientFactory>
>('MICROSOFT_MSAL_CLIENT_FACTORY', {
  providedIn: 'root',
  factory: () => async () => {
    const msal = await import('@azure/msal-browser');
    return (configuration: Configuration) => new msal.PublicClientApplication(configuration);
  },
});

const MSAL_SCOPES = ['openid'];
const MSAL_PROMPT = 'select_account';
/** Códigos do MSAL que significam "usuário desistiu" (não são erro). */
const MSAL_CANCELLED_CODES = new Set(['user_cancelled', 'interaction_in_progress']);

/**
 * Obtém um `id_token` NOVO da Microsoft por popup (MSAL). Usado para vincular a conta no perfil e,
 * genericamente, para reautenticar (ex.: exclusão de conta). O token é repassado e descartado:
 * cache em memória, nunca persistido em storage. O login do app não passa por aqui.
 */
@Injectable({ providedIn: 'root' })
export class MicrosoftMsalLinkClient {
  private readonly config = inject(MICROSOFT_MSAL_CONFIG);
  private readonly loadFactory = inject(MICROSOFT_MSAL_CLIENT_FACTORY);
  private readonly document = inject(DOCUMENT);

  isEnabled(): boolean {
    return this.config.enabled === true && this.config.clientId.trim().length > 0;
  }

  /** Abre o popup e devolve o `id_token`, ou `null` quando o usuário cancela/fecha o popup. */
  async acquireIdToken(): Promise<string | null> {
    if (!this.isEnabled()) {
      throw new Error('Microsoft MSAL is not configured.');
    }

    const origin = this.document.defaultView?.location?.origin ?? '';
    const redirectUri = `${origin}${this.config.redirectPath}`;
    const createClient = await this.loadFactory();
    const app = createClient({
      auth: {
        clientId: this.config.clientId.trim(),
        authority: this.config.authority,
        redirectUri,
      },
      cache: { cacheLocation: 'memory' },
    });

    try {
      await app.initialize();
      const result = await app.loginPopup({
        scopes: MSAL_SCOPES,
        prompt: MSAL_PROMPT,
        redirectUri,
      });
      return result.idToken?.length ? result.idToken : null;
    } catch (error) {
      const code = (error as { errorCode?: unknown } | null)?.errorCode;
      if (typeof code === 'string' && MSAL_CANCELLED_CODES.has(code)) {
        return null;
      }
      throw error;
    }
  }
}
