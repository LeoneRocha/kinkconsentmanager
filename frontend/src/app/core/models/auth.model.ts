import type { AppRole } from './app-role.model';
import type { ExternalIdentityProvider } from './external-identity.model';

export interface AuthUser {
  readonly id: number;
  readonly login: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly lastLoginAt?: string | null;
  /** Conta possui senha local (contas criadas via provedor externo não possuem). */
  readonly hasPassword?: boolean;
  /** Conta possui e-mail cadastrado (contas via provedor externo não possuem: sem recuperação por e-mail). */
  readonly hasEmail?: boolean;
  /** Provedores externos vinculados (nunca expõe o identificador do provedor). */
  readonly linkedProviders?: readonly ExternalIdentityProvider[];
  /** Indica se a conta já aceitou a versão vigente dos Termos de Uso. */
  readonly hasAcceptedCurrentTerms?: boolean;
  /** Versão dos Termos de Uso aceita pela conta, quando houver. */
  readonly acceptedTermsVersion?: string | null;
  /** Data/hora UTC do aceite dos Termos de Uso, quando houver. */
  readonly termsAcceptedAtUtc?: string | null;
  /** Papéis da conta (opcional: a API ainda não envia; ausente equivale a nenhum papel). */
  readonly roles?: readonly AppRole[];
  /** `true` quando desvincular a última forma de login apagou a conta (a sessão deve ser encerrada). */
  readonly accountDeleted?: boolean;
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
  readonly acceptTerms: boolean;
  readonly termsVersion?: string;
  /** Idioma realmente exibido nos Termos no momento do aceite (pt-BR, en-US ou es-ES). */
  readonly termsLanguage?: string;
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
  userInactive: 'Auth.UserInactive',
  loginAlreadyExists: 'Auth.LoginAlreadyExists',
  externalTokenInvalid: 'Auth.ExternalTokenInvalid',
  externalProviderUnavailable: 'Auth.ExternalProviderUnavailable',
  externalProviderNotSupported: 'Auth.ExternalProviderNotSupported',
  externalLoginSucceeded: 'Auth.ExternalLoginSucceeded',
  externalAccountCreated: 'Auth.ExternalAccountCreated',
  externalLoginGenerationFailed: 'Auth.ExternalLoginGenerationFailed',
  externalProviderAlreadyLinked: 'Auth.ExternalProviderAlreadyLinked',
  externalAlreadyLinkedToAnotherAccount: 'Auth.ExternalAlreadyLinkedToAnotherAccount',
  externalLinked: 'Auth.ExternalLinked',
  externalUnlinked: 'Auth.ExternalUnlinked',
  externalNotLinked: 'Auth.ExternalNotLinked',
  externalUnlinkWouldLockAccount: 'Auth.ExternalUnlinkWouldLockAccount',
  externalMultipleLinksDisabled: 'Auth.ExternalMultipleLinksDisabled',
  externalReauthMismatch: 'Auth.ExternalReauthMismatch',
  externalReauthExpired: 'Auth.ExternalReauthExpired',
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
  readonly refreshToken?: string;
  readonly expiresAtUtc: string;
  readonly refreshTokenExpiresAtUtc?: string;
  readonly user: AuthUser;
  readonly tokenType?: string;
}

export interface ExternalLoginResponse extends LoginResponse {
  /** `true` quando o login externo criou uma conta nova (login gerado automaticamente). */
  readonly isNewAccount: boolean;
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
