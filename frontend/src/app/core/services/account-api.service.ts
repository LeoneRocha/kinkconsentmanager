import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, tap, throwError } from 'rxjs';
import {
  AcceptTermsRequest,
  ACCOUNT_MESSAGE_KEYS,
  AccountApiError,
  ApiServiceResponse,
  AUTH_MESSAGE_KEYS,
  AuthUser,
  ChangeLoginRequest,
  ChangePasswordRequest,
  DeleteAccountRequest,
  EXTERNAL_PROVIDER_ROUTE,
  ExternalIdentityProvider,
  UnlinkAccountDeletionConfirmation,
} from '../models';
import { trimTrailingSlashes } from '../utils/url-path.helpers';
import { AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';
import { I18nService } from './i18n.service';
import { TERMS_ACCEPTANCE_CONFIG } from './terms-acceptance.config';

type AccountFallbackKey =
  | 'account.changePassword.errorFallback'
  | 'account.delete.errorFallback'
  | 'account.linkedAccounts.errorFallback'
  | 'account.changeLogin.errorFallback'
  | 'account.terms.errorFallback';

/**
 * Serviço HTTP das operações autenticadas de conta em `/api/v1/account`.
 */
@Injectable({ providedIn: 'root' })
export class AccountApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly i18n = inject(I18nService);
  private readonly authService = inject(AuthService);
  private readonly termsConfig = inject(TERMS_ACCEPTANCE_CONFIG);

  /**
   * Recarrega o usuário autenticado (`/auth/me`) com flags de credencial e provedores vinculados,
   * atualizando a sessão local.
   */
  refreshCurrentUser(): Observable<AuthUser> {
    return this.http
      .get<ApiServiceResponse<AuthUser>>(this.buildAuthMeUrl(), {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => this.unwrapUser(response, 'account.linkedAccounts.errorFallback')),
        tap((user) => this.authService.updateCurrentUser(user)),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.linkedAccounts.errorFallback')),
        ),
      );
  }

  /**
   * Vincula o provedor externo à conta autenticada usando um `id_token` recém-emitido.
   */
  linkExternalProvider(provider: ExternalIdentityProvider, idToken: string): Observable<AuthUser> {
    return this.http
      .post<ApiServiceResponse<AuthUser>>(
        this.buildUrl(`external-logins/${EXTERNAL_PROVIDER_ROUTE[provider]}`),
        { idToken },
        { headers: this.buildLocaleHeaders() },
      )
      .pipe(
        map((response) => this.unwrapUser(response, 'account.linkedAccounts.errorFallback')),
        tap((user) => this.authService.updateCurrentUser(user)),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.linkedAccounts.errorFallback')),
        ),
      );
  }

  /**
   * Remove o vínculo do provedor externo. O backend identifica a sessão atual via cookie `HttpOnly`
   * para manter apenas a sessão corrente e revogar as demais. Quando a ação removeria a última forma de login
   * de uma conta sem senha, `accountDeletion` confirma a exclusão da conta (`confirmAccountDeletion=true` +
   * reautenticação); a resposta traz `accountDeleted: true`.
   */
  unlinkExternalProvider(
    provider: ExternalIdentityProvider,
    accountDeletion?: UnlinkAccountDeletionConfirmation,
  ): Observable<AuthUser> {
    return this.sendUnlink(`external-logins/${EXTERNAL_PROVIDER_ROUTE[provider]}`, accountDeletion);
  }

  /**
   * Remove todos os vínculos externos (único ponto que limpa a coleção no backend). Sem senha, a ação apaga a conta
   * e exige `accountDeletion` (confirmação + reautenticação).
   */
  unlinkAllExternalProviders(
    accountDeletion?: UnlinkAccountDeletionConfirmation,
  ): Observable<AuthUser> {
    return this.sendUnlink('external-logins', accountDeletion);
  }

  /**
   * Altera o login (nome de usuário) da conta autenticada.
   */
  changeLogin(payload: ChangeLoginRequest): Observable<AuthUser> {
    return this.http
      .patch<ApiServiceResponse<AuthUser>>(this.buildUrl('login'), payload, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => this.unwrapUser(response, 'account.changeLogin.errorFallback')),
        tap((user) => this.authService.updateCurrentUser(user)),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.changeLogin.errorFallback')),
        ),
      );
  }

  /**
   * Altera a senha do usuário autenticado e revoga refresh tokens ativos no servidor.
   */
  changePassword(payload: ChangePasswordRequest): Observable<void> {
    return this.http
      .post<ApiServiceResponse<boolean>>(this.buildUrl('password'), payload, {
        headers: this.buildLocaleHeaders(),
        withCredentials: true,
      })
      .pipe(
        map((response) => this.unwrapSuccess(response, 'account.changePassword.errorFallback')),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.changePassword.errorFallback')),
        ),
      );
  }

  /**
   * Executa a exclusão definitiva da conta autenticada e dos dados associados (LGPD); só o registro do aceite dos Termos é mantido como prova.
   */
  deleteAccount(payload: DeleteAccountRequest): Observable<void> {
    return this.http
      .delete<ApiServiceResponse<boolean>>(this.buildUrl(), {
        body: payload,
        headers: this.buildLocaleHeaders(),
        withCredentials: true,
      })
      .pipe(
        map((response) => this.unwrapSuccess(response, 'account.delete.errorFallback')),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.delete.errorFallback')),
        ),
      );
  }

  /**
   * Registra o aceite explícito e versionado dos Termos de Uso pelo usuário autenticado.
   */
  acceptTerms(consentVersion?: string): Observable<AuthUser> {
    const resolvedVersion = consentVersion ?? this.termsConfig.currentVersion;
    const termsLanguage = this.i18n.currentLang();
    const payload: AcceptTermsRequest = resolvedVersion
      ? { accepted: true, consentVersion: resolvedVersion, termsLanguage }
      : { accepted: true, termsLanguage };

    return this.http
      .post<ApiServiceResponse<AuthUser>>(this.buildUrl('terms/accept'), payload, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => this.unwrapUser(response, 'account.terms.errorFallback')),
        tap((user) => this.authService.updateCurrentUser(user)),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.terms.errorFallback')),
        ),
      );
  }

  private sendUnlink(
    path: string,
    accountDeletion: UnlinkAccountDeletionConfirmation | undefined,
  ): Observable<AuthUser> {
    return this.http
      .delete<ApiServiceResponse<AuthUser>>(this.buildUrl(path), {
        body: accountDeletion
          ? {
              externalProvider: accountDeletion.externalProvider,
              externalIdToken: accountDeletion.externalIdToken,
            }
          : {},
        params: accountDeletion ? { confirmAccountDeletion: 'true' } : {},
        headers: this.buildLocaleHeaders(),
        withCredentials: true,
      })
      .pipe(
        map((response) => this.unwrapUser(response, 'account.linkedAccounts.errorFallback')),
        tap((user) => {
          if (user.accountDeleted !== true) {
            this.authService.updateCurrentUser(user);
          }
        }),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.linkedAccounts.errorFallback')),
        ),
      );
  }

  private unwrapUser(
    response: ApiServiceResponse<AuthUser> | null | undefined,
    fallbackKey: AccountFallbackKey,
  ): AuthUser {
    this.unwrapSuccess(response as ApiServiceResponse<boolean> | null | undefined, fallbackKey);
    if (
      response?.data &&
      (typeof response.data.login === 'string' || response.data.accountDeleted === true)
    ) {
      return response.data;
    }
    throw new AccountApiError(this.i18n.translateProfile(fallbackKey));
  }

  private unwrapSuccess(
    response: ApiServiceResponse<boolean> | null | undefined,
    fallbackKey: AccountFallbackKey,
  ): void {
    if (response?.isSuccess === false || response?.success === false) {
      const messageKey = response.messageKey ?? null;
      const localized =
        this.translateMessageKey(messageKey) ??
        response.message?.trim() ??
        this.i18n.translateProfile(fallbackKey);
      throw new AccountApiError(localized, messageKey, response.statusCode ?? null);
    }
  }

  private buildAccountError(error: unknown, fallbackKey: AccountFallbackKey): AccountApiError {
    if (error instanceof AccountApiError) {
      return error;
    }

    if (error instanceof HttpErrorResponse) {
      const messageKey = this.extractMessageKey(error.error);
      const message = this.extractHttpMessage(error, messageKey, fallbackKey);
      return new AccountApiError(message, messageKey, error.status);
    }

    return new AccountApiError(this.i18n.translateProfile(fallbackKey));
  }

  private extractHttpMessage(
    error: HttpErrorResponse,
    messageKey: string | null,
    fallbackKey: AccountFallbackKey,
  ): string {
    if (error.status === 0 || error.status >= 500) {
      return this.i18n.translateProfile(fallbackKey);
    }

    const mapped =
      this.translateMessageKey(this.extractNestedErrorKey(error.error)) ??
      this.translateMessageKey(messageKey);
    if (mapped !== null) {
      return mapped;
    }

    const fromBody = this.extractMessageFromBody(error.error);
    if (fromBody !== null) {
      return fromBody;
    }

    return this.i18n.translateProfile(fallbackKey);
  }

  private extractNestedErrorKey(body: unknown): string | null {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }

    const errors = (body as Record<string, unknown>)['errors'];
    if (!Array.isArray(errors) || errors.length === 0) {
      return null;
    }

    const first = errors[0] as Record<string, unknown> | null;
    if (!first || typeof first !== 'object') {
      return null;
    }

    const key = first['messageKey'] ?? first['code'];
    return typeof key === 'string' && key.trim().length > 0 ? key.trim() : null;
  }

  private extractMessageKey(body: unknown): string | null {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }

    const record = body as Record<string, unknown>;
    const direct = record['messageKey'];
    if (typeof direct === 'string' && direct.trim().length > 0) {
      return direct.trim();
    }

    return this.extractNestedErrorKey(body);
  }

  private translateMessageKey(messageKey: string | null): string | null {
    switch (messageKey) {
      case ACCOUNT_MESSAGE_KEYS.currentPasswordInvalid:
        return this.i18n.translateProfile('account.errors.currentPasswordInvalid');
      case ACCOUNT_MESSAGE_KEYS.newPasswordMustDiffer:
        return this.i18n.translateProfile('account.errors.newPasswordMustDiffer');
      case ACCOUNT_MESSAGE_KEYS.deleteConfirmationInvalid:
        return this.i18n.translateProfile('account.errors.deleteConfirmationInvalid');
      case ACCOUNT_MESSAGE_KEYS.userNotFound:
        return this.i18n.translateProfile('account.errors.userNotFound');
      case ACCOUNT_MESSAGE_KEYS.passwordNotSet:
        return this.i18n.translateProfile('account.errors.passwordNotSet');
      case ACCOUNT_MESSAGE_KEYS.deleteRequiresCredential:
        return this.i18n.translateProfile('account.errors.deleteRequiresCredential');
      case AUTH_MESSAGE_KEYS.loginAlreadyExists:
        return this.i18n.translateProfile('account.errors.loginAlreadyExists');
      case AUTH_MESSAGE_KEYS.externalAlreadyLinkedToAnotherAccount:
        return this.i18n.translateProfile('account.errors.externalAlreadyLinkedToAnotherAccount');
      case AUTH_MESSAGE_KEYS.externalProviderAlreadyLinked:
        return this.i18n.translateProfile('account.errors.externalProviderAlreadyLinked');
      case AUTH_MESSAGE_KEYS.externalUnlinkWouldLockAccount:
        return this.i18n.translateProfile('account.errors.externalUnlinkWouldLockAccount');
      case AUTH_MESSAGE_KEYS.externalMultipleLinksDisabled:
        return this.i18n.translateProfile('account.errors.externalMultipleLinksDisabled');
      case AUTH_MESSAGE_KEYS.externalNotLinked:
        return this.i18n.translateProfile('account.errors.externalNotLinked');
      case AUTH_MESSAGE_KEYS.externalTokenInvalid:
        return this.i18n.translateProfile('account.errors.externalTokenInvalid');
      case AUTH_MESSAGE_KEYS.externalReauthMismatch:
        return this.i18n.translateProfile('account.errors.externalReauthMismatch');
      case AUTH_MESSAGE_KEYS.externalReauthExpired:
        return this.i18n.translateProfile('account.errors.externalReauthExpired');
      case AUTH_MESSAGE_KEYS.externalProviderUnavailable:
        return this.i18n.translateProfile('account.errors.externalProviderUnavailable');
      case AUTH_MESSAGE_KEYS.externalProviderNotSupported:
        return this.i18n.translateProfile('account.errors.externalProviderNotSupported');
      case ACCOUNT_MESSAGE_KEYS.termsAcceptFailed:
        return this.i18n.translateProfile('account.terms.errorFallback');
      default:
        return null;
    }
  }

  private extractMessageFromBody(body: unknown): string | null {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }

    const record = body as Record<string, unknown>;
    const errors = record['errors'];
    if (Array.isArray(errors) && errors.length > 0) {
      const first = errors[0] as Record<string, unknown> | null;
      if (first && typeof first === 'object') {
        const desc = first['description'] ?? first['message'] ?? first['defaultMessage'];
        if (typeof desc === 'string' && desc.trim().length > 0) {
          return desc.trim();
        }
      }
    }

    const message = record['message'];
    if (typeof message === 'string' && message.trim().length > 0) {
      return message.trim();
    }

    return null;
  }

  private buildUrl(suffix = ''): string {
    const base = trimTrailingSlashes(this.apiBaseUrl.trim());
    const path = suffix ? `api/v1/account/${suffix}` : 'api/v1/account';
    return base ? `${base}/${path}` : `/${path}`;
  }

  private buildAuthMeUrl(): string {
    const base = trimTrailingSlashes(this.apiBaseUrl.trim());
    return base ? `${base}/api/v1/auth/me` : '/api/v1/auth/me';
  }

  private buildLocaleHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Accept-Language': this.i18n.currentLang(),
    });
  }
}
