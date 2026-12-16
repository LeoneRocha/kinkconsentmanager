import type { AuthenticationResult } from '@azure/msal-browser';
import { MsalPublicClient, MsalPublicClientFactory } from './microsoft-msal-link.client';

/** Dublê do MSAL para specs: devolve um `id_token` fixo ou falha com o código informado. */
export class FakeMsalPublicClient implements MsalPublicClient {
  readonly loginRequests: { scopes: string[]; prompt: string; redirectUri: string }[] = [];
  initializeCount = 0;
  idToken = 'msal-id-token';
  failWithCode: string | null = null;

  initialize(): Promise<void> {
    this.initializeCount += 1;
    return Promise.resolve();
  }

  loginPopup(request: {
    scopes: string[];
    prompt: string;
    redirectUri: string;
  }): Promise<AuthenticationResult> {
    this.loginRequests.push(request);
    if (this.failWithCode) {
      return Promise.reject(
        Object.assign(new Error(this.failWithCode), { errorCode: this.failWithCode }),
      );
    }
    return Promise.resolve({ idToken: this.idToken } as AuthenticationResult);
  }
}

/** Fábrica que registra as configurações recebidas e devolve sempre o mesmo `FakeMsalPublicClient`. */
export function createFakeMsalFactory(client: FakeMsalPublicClient): {
  load: () => Promise<MsalPublicClientFactory>;
  configurations: unknown[];
} {
  const configurations: unknown[] = [];
  return {
    configurations,
    load: () =>
      Promise.resolve((configuration) => {
        configurations.push(configuration);
        return client;
      }),
  };
}
