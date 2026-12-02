export interface AuthUser {
  readonly id: number;
  readonly login: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly lastLoginAt?: string | null;
}

export interface LoginRequest {
  readonly loginOrEmail: string;
  readonly password: string;
}

export interface RegisterRequest {
  readonly login: string;
  readonly email: string;
  readonly password: string;
  readonly confirmPassword: string;
}

export interface ForgotPasswordRequest {
  readonly email: string;
}

export interface ResetPasswordWithTemporaryRequest {
  readonly email: string;
  readonly temporaryPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
}

export interface ActivateAccountRequest {
  readonly token: string;
}

export interface ResendActivationRequest {
  readonly email: string;
}

/**
 * Chaves de mensagem (`messageKey`) retornadas pela API de autenticação e consumidas pela UI.
 */
export const AUTH_MESSAGE_KEYS = {
  userRegisteredPendingActivation: 'Auth.UserRegisteredPendingActivation',
  accountPendingActivation: 'Auth.AccountPendingActivation',
  accountActivated: 'Auth.AccountActivated',
  activationTokenInvalid: 'Auth.ActivationTokenInvalid',
  activationTokenExpired: 'Auth.ActivationTokenExpired',
  activationResendAccepted: 'Auth.ActivationResendAccepted',
  passwordRecoveryAccepted: 'Auth.PasswordRecoveryAccepted',
  temporaryPasswordExpired: 'Auth.TemporaryPasswordExpired',
  temporaryPasswordInvalid: 'Auth.TemporaryPasswordInvalid',
  passwordResetSuccessful: 'Auth.PasswordResetSuccessful',
} as const;

export type AuthPendingActivationMessageKey =
  | typeof AUTH_MESSAGE_KEYS.userRegisteredPendingActivation
  | typeof AUTH_MESSAGE_KEYS.accountPendingActivation;

/**
 * Resultado discriminado do cadastro: conta criada já ativa (legado) ou pendente de ativação por e-mail.
 */
export type RegisterOutcome =
  | { readonly kind: 'created'; readonly user: AuthUser }
  | {
      readonly kind: 'pendingActivation';
      readonly email: string;
      readonly messageKey: AuthPendingActivationMessageKey;
    };

/**
 * Erro tipado de autenticação com `messageKey` da API (quando disponível) e status HTTP.
 */
export class AuthApiError extends Error {
  constructor(
    message: string,
    readonly messageKey: string | null = null,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'AuthApiError';
  }
}

export interface LoginResponse {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAtUtc: string;
  readonly refreshTokenExpiresAtUtc: string;
  readonly user: AuthUser;
  readonly tokenType?: string;
}

export interface ApiServiceErrorItem {
  readonly field?: string;
  readonly message?: string;
  readonly code?: string;
}

export interface ApiServiceResponse<T> {
  readonly success?: boolean;
  readonly isSuccess?: boolean;
  readonly statusCode?: number;
  readonly message?: string;
  readonly messageKey?: string;
  readonly data?: T;
  readonly errors?: readonly ApiServiceErrorItem[];
}

export type AuthPanelView = 'promo' | 'login' | 'register';

export interface AuthSessionState {
  readonly user: AuthUser | null;
  readonly accessToken: string | null;
  readonly refreshToken: string | null;
  readonly expiresAtUtc: string | null;
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
}
