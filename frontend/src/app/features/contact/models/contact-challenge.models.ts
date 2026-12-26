import { InjectionToken } from '@angular/core';
import type { Observable } from 'rxjs';

export type ContactChallengeStatus = 'idle' | 'loading' | 'solving' | 'verified' | 'error';

export interface ContactChallengeResponse {
  readonly algorithm: string;
  readonly challenge: string;
  readonly salt: string;
  readonly maxNumber: number;
  readonly issuedAtUtc: string;
  readonly expiresAtUtc: string;
  readonly pepperVersion: number;
  readonly signature: string;
  readonly imagesEnabled: boolean;
}

export interface ContactChallengeSolution {
  readonly algorithm: string;
  readonly challenge: string;
  readonly salt: string;
  readonly maxNumber: number;
  readonly issuedAtUtc: string;
  readonly expiresAtUtc: string;
  readonly pepperVersion: number;
  readonly signature: string;
  readonly number: number;
}

export type ContactChallengeProvider = () => Observable<ContactChallengeResponse>;

/**
 * Provider desacoplado para obter um novo desafio PoW do backend.
 * Permite testar `ContactChallengeFacade` antes da integração com `ContactApiService`.
 */
export const CONTACT_CHALLENGE_PROVIDER = new InjectionToken<ContactChallengeProvider>(
  'CONTACT_CHALLENGE_PROVIDER',
);
