import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';
import {
  ACCOUNT_MESSAGE_KEYS,
  AccountApiError,
  ApiServiceResponse,
  ChangePasswordRequest,
  DeleteAccountRequest,
} from '../models';
import { trimTrailingSlashes } from '../utils/url-path.helpers';
import { API_BASE_URL } from './base-data.service';
import { I18nService } from './i18n.service';

type AccountFallbackKey = 'account.changePassword.errorFallback' | 'account.delete.errorFallback';

/**
 * Serviço HTTP das operações autenticadas de conta em `/api/v1/account`.
 */
@Injectable({ providedIn: 'root' })
export class AccountApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly i18n = inject(I18nService);

  /**
   * Altera a senha do usuário autenticado e revoga refresh tokens ativos no servidor.
   */
  changePassword(payload: ChangePasswordRequest): Observable<void> {
    return this.http
      .post<ApiServiceResponse<boolean>>(this.buildUrl('password'), payload, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => this.unwrapSuccess(response, 'account.changePassword.errorFallback')),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.changePassword.errorFallback')),
        ),
      );
  }

  /**
   * Executa a exclusão definitiva da conta autenticada e de todos os dados associados (LGPD).
   */
  deleteAccount(payload: DeleteAccountRequest): Observable<void> {
    return this.http
      .delete<ApiServiceResponse<boolean>>(this.buildUrl(), {
        body: payload,
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => this.unwrapSuccess(response, 'account.delete.errorFallback')),
        catchError((error: unknown) =>
          throwError(() => this.buildAccountError(error, 'account.delete.errorFallback')),
        ),
      );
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

  private buildLocaleHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Accept-Language': this.i18n.currentLang(),
    });
  }
}
