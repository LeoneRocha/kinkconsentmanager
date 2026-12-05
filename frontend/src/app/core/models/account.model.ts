export interface ChangePasswordRequest {
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
}

export interface DeleteAccountRequest {
  readonly currentPassword: string;
  readonly confirmation: string;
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
