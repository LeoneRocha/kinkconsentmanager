import type { ContactSupportCategory } from '../../../shared/components/contact-category-select';
import type { ContactChallengeSolution } from './contact-challenge.models';

export interface ContactSubmissionPayload {
  readonly category: ContactSupportCategory;
  readonly subject: string;
  readonly senderIdentity: string | null;
  readonly replyEmail: string | null;
  readonly descriptionMarkdown: string;
  readonly website: string;
  readonly challenge: ContactChallengeSolution;
}

export interface ContactSubmissionResult {
  readonly accepted: boolean;
  readonly retryAfterSeconds: number | null;
}

export type ContactApiErrorKind =
  | 'validation'
  | 'challenge'
  | 'duplicate'
  | 'rateLimited'
  | 'tooLarge'
  | 'unavailable'
  | 'offline'
  | 'unconfirmed';

export class ContactApiError extends Error {
  readonly kind: ContactApiErrorKind;
  readonly statusCode: number;
  readonly errorCode?: string;
  readonly retryAfterSeconds?: number;
  readonly fieldErrors?: Readonly<Record<string, string>>;
  readonly messageKey?: string;

  constructor(options: {
    readonly kind: ContactApiErrorKind;
    readonly statusCode: number;
    readonly message: string;
    readonly errorCode?: string;
    readonly retryAfterSeconds?: number;
    readonly fieldErrors?: Readonly<Record<string, string>>;
    readonly messageKey?: string;
  }) {
    super(options.message);
    this.name = 'ContactApiError';
    this.kind = options.kind;
    this.statusCode = options.statusCode;
    this.errorCode = options.errorCode;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.fieldErrors = options.fieldErrors;
    this.messageKey = options.messageKey;
  }
}

export const CONTACT_ERROR_CODES = {
  challengeInvalid: 'CONTACT_CHALLENGE_INVALID',
  challengeExpired: 'CONTACT_CHALLENGE_EXPIRED',
  challengeTooFast: 'CONTACT_CHALLENGE_TOO_FAST',
  challengeAlreadyUsed: 'CONTACT_CHALLENGE_ALREADY_USED',
  imagesDisabled: 'CONTACT_IMAGES_DISABLED',
  imageInvalid: 'CONTACT_IMAGE_INVALID',
  imageLimit: 'CONTACT_IMAGE_LIMIT',
  duplicateBlocked: 'CONTACT_DUPLICATE_BLOCKED',
  dispatchFailed: 'CONTACT_DISPATCH_FAILED',
  descriptionTooLong: 'CONTACT_DESCRIPTION_TOO_LONG',
} as const;
