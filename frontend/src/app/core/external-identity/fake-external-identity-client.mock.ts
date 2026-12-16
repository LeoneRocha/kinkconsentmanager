import { ExternalIdentityProvider } from '../models';
import { ExternalButtonOptions, ExternalIdentityClient } from './external-identity-client';

/** Dublê de `ExternalIdentityClient` para specs: registra renderizações e permite emitir um `id_token`. */
export class FakeExternalIdentityClient implements ExternalIdentityClient {
  readonly renders: { host: HTMLElement; options: ExternalButtonOptions }[] = [];
  disposeCount = 0;
  failRender = false;
  freshTokenSupported = true;
  private callback: ((idToken: string) => void) | null = null;

  constructor(
    readonly provider: ExternalIdentityProvider = 'Google',
    private enabled = true,
  ) {}

  isEnabled(): boolean {
    return this.enabled;
  }

  supportsFreshToken(): boolean {
    return this.freshTokenSupported;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  renderButton(
    host: HTMLElement,
    options: ExternalButtonOptions,
    onIdToken: (idToken: string) => void,
  ): Promise<void> {
    if (this.failRender) {
      return Promise.reject(new Error('render failed'));
    }
    this.renders.push({ host, options });
    this.callback = onIdToken;
    return Promise.resolve();
  }

  /** Simula o provedor devolvendo a credencial ao último botão renderizado. */
  emitIdToken(idToken: string): void {
    this.callback?.(idToken);
  }

  /** Simula uma falha inesperada do provedor após o clique (ex.: erro do popup). */
  emitError(error: unknown = new Error('provider failed')): void {
    this.renders.at(-1)?.options.onError?.(error);
  }

  dispose(): void {
    this.disposeCount += 1;
  }
}
