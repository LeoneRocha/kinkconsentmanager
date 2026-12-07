import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { EXTERNAL_IDENTITY_CLIENTS } from './external-identity-client';
import { GoogleIdentityClient } from './google/google-identity.client';

/**
 * Registra os provedores de identidade externa. Novo provedor = novo client + `withX()`; telas não mudam.
 *
 * @example provideExternalIdentity(withGoogle())
 */
export function provideExternalIdentity(...features: EnvironmentProviders[]): EnvironmentProviders {
  return makeEnvironmentProviders(features);
}

/** Registra o `GoogleIdentityClient` no token multi `EXTERNAL_IDENTITY_CLIENTS`. */
export function withGoogle(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: EXTERNAL_IDENTITY_CLIENTS, useExisting: GoogleIdentityClient, multi: true },
  ]);
}
