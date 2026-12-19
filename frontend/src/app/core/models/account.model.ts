import type { ExternalIdentityProvider } from './external-identity.model';

export interface ChangePasswordRequest {
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
}

/**
 * Exclusão definitiva: modo senha (`currentPassword`) ou modo reautenticação externa
 * (`externalProvider` + `externalIdToken` recém-emitido; validade de 5 min no backend).
 */
export interface DeleteAccountRequest {
  readonly currentPassword?: string | null;
  readonly confirmation: string;
  readonly externalProvider?: ExternalIdentityProvider | null;
  readonly externalIdToken?: string | null;
}

/**
 * Confirmação da exclusão de conta ao desvincular a última forma de login de uma conta sem senha:
 * `confirmAccountDeletion` (query) + reautenticação no provedor (`externalProvider` + `externalIdToken` recente).
 */
export interface UnlinkAccountDeletionConfirmation {
  readonly externalProvider: ExternalIdentityProvider;
  readonly externalIdToken: string;
}

export interface ChangeLoginRequest {
  readonly login: string;
}

export interface AcceptTermsRequest {
  readonly accepted: boolean;
  readonly consentVersion?: string;
  /** Idioma realmente exibido nos Termos no momento do aceite (pt-BR, en-US ou es-ES). */
  readonly termsLanguage?: string;
}

/**
 * Chaves de mensagem (`messageKey`) retornadas pela API de conta (`/api/v1/account`).
 */
export const ACCOUNT_MESSAGE_KEYS = {
  passwordChanged: 'Account.PasswordChanged',
  passwordChangeFailed: 'Account.PasswordChangeFailed',
  currentPasswordInvalid: 'Account.CurrentPasswordInvalid',
  newPasswordMustDiffer: 'Account.NewPasswordMustDiffer',
  deleted: 'Account.Deleted',
  deleteFailed: 'Account.DeleteFailed',
  deleteConfirmationInvalid: 'Account.DeleteConfirmationInvalid',
  userNotFound: 'Account.UserNotFound',
  passwordNotSet: 'Account.PasswordNotSet',
  loginChanged: 'Account.LoginChanged',
  loginChangeFailed: 'Account.LoginChangeFailed',
  deleteRequiresCredential: 'Account.DeleteRequiresCredential',
  termsAccepted: 'Account.TermsAccepted',
  termsAcceptFailed: 'Account.TermsAcceptFailed',
} as const;

/**
 * Erro tipado das operações de conta com `messageKey` da API (quando disponível) e status HTTP.
 */
export class AccountApiError extends Error {
  constructor(
    message: string,
    readonly messageKey: string | null = null,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'AccountApiError';
  }
}
