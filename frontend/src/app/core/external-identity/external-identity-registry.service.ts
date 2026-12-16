import { inject, Injectable } from '@angular/core';
import { ExternalIdentityProvider } from '../models';
import { EXTERNAL_IDENTITY_CLIENTS, ExternalIdentityClient } from './external-identity-client';

/**
 * Factory/registry dos clients de identidade externa: resolve o client por provedor e lista os habilitados.
 */
@Injectable({ providedIn: 'root' })
export class ExternalIdentityRegistry {
  private readonly clients: readonly ExternalIdentityClient[] =
    inject(EXTERNAL_IDENTITY_CLIENTS, { optional: true }) ?? [];

  /** Provedores registrados e habilitados neste ambiente, na ordem de registro. */
  enabledProviders(): ExternalIdentityProvider[] {
    const seen = new Set<ExternalIdentityProvider>();
    return this.clients
      .filter((client) => client.isEnabled())
      .map((client) => client.provider)
      .filter((provider) => {
        if (seen.has(provider)) {
          return false;
        }
        seen.add(provider);
        return true;
      });
  }

  /** O provedor está habilitado e consegue emitir um `id_token` novo (reautenticação/vínculo) neste ambiente. */
  canObtainFreshToken(provider: ExternalIdentityProvider): boolean {
    const client = this.get(provider);
    return client !== undefined && (client.supportsFreshToken?.() ?? true);
  }

  /** Client habilitado do provedor, ou `undefined` quando ausente/desabilitado. */
  get(provider: ExternalIdentityProvider): ExternalIdentityClient | undefined {
    return this.clients.find((client) => client.provider === provider && client.isEnabled());
  }
}
