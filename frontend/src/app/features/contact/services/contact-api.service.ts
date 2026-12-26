import { HttpClient, HttpContext, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, throwError, timeout, TimeoutError } from 'rxjs';
import {
  parseRetryAfterMs,
  SKIP_GLOBAL_RESILIENCE_HANDLING,
} from '../../../core/interceptors/resilience.interceptor';
import type { ApiServiceResponse } from '../../../core/models';
import { API_BASE_URL, I18nService } from '../../../core/services';
import { trimTrailingSlashes } from '../../../core/utils/url-path.helpers';
import type { RichTextAttachedImage } from '../../../shared/components/rich-text-editor';
import type { ContactChallengeResponse } from '../models/contact-challenge.models';
import {
  CONTACT_ERROR_CODES,
  ContactApiError,
  type ContactSubmissionPayload,
  type ContactSubmissionResult,
} from '../models/contact-submission.models';

/** Espera máxima por resposta da API de contato; ao estourar, a requisição é cancelada. */
export const CONTACT_REQUEST_TIMEOUT_MS = 30_000;

const DEFAULT_RETRY_AFTER_SECONDS = 60;
const CHALLENGE_ERROR_CODE_SET = new Set<string>([
  CONTACT_ERROR_CODES.challengeInvalid,
  CONTACT_ERROR_CODES.challengeExpired,
  CONTACT_ERROR_CODES.challengeTooFast,
  CONTACT_ERROR_CODES.challengeAlreadyUsed,
]);

interface HttpErrorDetails {
  readonly message: string;
  readonly errorCode: string | undefined;
  readonly messageKey: string | undefined;
}

/**
 * Cliente HTTP da feature de Contato (`/api/v1/contact`).
 * Todas as requisições usam `SKIP_GLOBAL_RESILIENCE_HANDLING` para tratar 429/503/5xx localmente.
 */
@Injectable({ providedIn: 'root' })
export class ContactApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly i18n = inject(I18nService);

  getChallenge(): Observable<ContactChallengeResponse> {
    return this.http
      .get<ApiServiceResponse<ContactChallengeResponse>>(this.buildUrl('challenge'), {
        headers: this.buildLocaleHeaders(),
        context: this.buildContext(),
      })
      .pipe(
        timeout({ first: CONTACT_REQUEST_TIMEOUT_MS }),
        map((response) => {
          if (!response?.data) {
            throw new ContactApiError({
              kind: 'unavailable',
              statusCode: response?.statusCode ?? 503,
              message: response?.message ?? 'challenge_unavailable',
              messageKey: response?.messageKey ?? undefined,
            });
          }
          return response.data;
        }),
        catchError((error: unknown) => throwError(() => this.mapError(error))),
      );
  }

  submit(
    payload: ContactSubmissionPayload,
    images: readonly RichTextAttachedImage[] = [],
  ): Observable<ContactSubmissionResult> {
    const formData = new FormData();
    formData.append('payload', JSON.stringify(payload));
    for (const image of images) {
      formData.append('images', image.blob, image.fileName);
    }

    return this.http
      .post<ApiServiceResponse<ContactSubmissionResult>>(this.buildUrl(), formData, {
        headers: this.buildLocaleHeaders(),
        context: this.buildContext(),
      })
      .pipe(
        timeout({ first: CONTACT_REQUEST_TIMEOUT_MS }),
        map((response) => ({
          accepted: response?.data?.accepted ?? true,
          retryAfterSeconds: response?.data?.retryAfterSeconds ?? null,
        })),
        catchError((error: unknown) => throwError(() => this.mapSubmitError(error))),
      );
  }

  // Sem resposta a tempo, o POST pode ter sido processado: o envio fica sem confirmação.
  private mapSubmitError(error: unknown): ContactApiError {
    if (error instanceof TimeoutError) {
      return new ContactApiError({ kind: 'unconfirmed', statusCode: 0, message: error.message });
    }
    return this.mapError(error);
  }

  private mapError(error: unknown): ContactApiError {
    if (error instanceof ContactApiError) {
      return error;
    }

    if (!(error instanceof HttpErrorResponse)) {
      return new ContactApiError({
        kind: 'unavailable',
        statusCode: 0,
        message: error instanceof Error ? error.message : 'contact_unavailable',
      });
    }

    return this.mapHttpError(error);
  }

  private mapHttpError(error: HttpErrorResponse): ContactApiError {
    const body = this.asRecord(error.error);
    const details = this.readErrorDetails(body, error);

    if (error.status === 0) {
      return new ContactApiError({ ...details, kind: 'offline', statusCode: 0 });
    }

    if (error.status === 413) {
      return new ContactApiError({ ...details, kind: 'tooLarge', statusCode: 413 });
    }

    if (error.status === 429) {
      return this.toThrottledError(details, body, error);
    }

    if (error.status >= 500) {
      return new ContactApiError({
        ...details,
        kind: 'unavailable',
        statusCode: error.status,
        errorCode: details.errorCode ?? CONTACT_ERROR_CODES.dispatchFailed,
      });
    }

    if (error.status === 400) {
      return this.toBadRequestError(details, body);
    }

    return new ContactApiError({ ...details, kind: 'unavailable', statusCode: error.status });
  }

  private readErrorDetails(
    body: Record<string, unknown> | null,
    error: HttpErrorResponse,
  ): HttpErrorDetails {
    return {
      errorCode: this.extractErrorCode(body),
      messageKey: typeof body?.['messageKey'] === 'string' ? body['messageKey'] : undefined,
      message:
        (typeof body?.['message'] === 'string' ? body['message'] : undefined) ??
        error.message ??
        `http_${error.status}`,
    };
  }

  private toThrottledError(
    details: HttpErrorDetails,
    body: Record<string, unknown> | null,
    error: HttpErrorResponse,
  ): ContactApiError {
    const isDuplicate = details.errorCode === CONTACT_ERROR_CODES.duplicateBlocked;
    return new ContactApiError({
      ...details,
      kind: isDuplicate ? 'duplicate' : 'rateLimited',
      statusCode: 429,
      retryAfterSeconds: this.resolveRetryAfterSeconds(body, error),
    });
  }

  private toBadRequestError(
    details: HttpErrorDetails,
    body: Record<string, unknown> | null,
  ): ContactApiError {
    const isChallengeError =
      details.errorCode !== undefined && CHALLENGE_ERROR_CODE_SET.has(details.errorCode);
    return new ContactApiError({
      ...details,
      kind: isChallengeError ? 'challenge' : 'validation',
      statusCode: 400,
      fieldErrors: isChallengeError ? undefined : this.extractFieldErrors(body),
    });
  }

  private resolveRetryAfterSeconds(
    body: Record<string, unknown> | null,
    error: HttpErrorResponse,
  ): number {
    const data = this.asRecord(body?.['data']);
    const bodySeconds = data?.['retryAfterSeconds'];
    if (typeof bodySeconds === 'number' && Number.isFinite(bodySeconds) && bodySeconds > 0) {
      return Math.ceil(bodySeconds);
    }

    const headerMs = parseRetryAfterMs(error.headers?.get('Retry-After') ?? null);
    if (headerMs !== null && headerMs > 0) {
      return Math.ceil(headerMs / 1000);
    }

    return DEFAULT_RETRY_AFTER_SECONDS;
  }

  private extractErrorCode(body: Record<string, unknown> | null): string | undefined {
    if (!body) {
      return undefined;
    }
    const errors = body['errors'];
    if (Array.isArray(errors)) {
      for (const entry of errors) {
        const record = this.asRecord(entry);
        const code = record?.['errorCode'] ?? record?.['code'];
        if (typeof code === 'string' && code.trim().length > 0) {
          return code.trim();
        }
      }
    }
    return undefined;
  }

  private extractFieldErrors(
    body: Record<string, unknown> | null,
  ): Readonly<Record<string, string>> | undefined {
    if (!body) {
      return undefined;
    }
    const errors = body['errors'];
    if (!Array.isArray(errors)) {
      return undefined;
    }
    const result: Record<string, string> = {};
    for (const entry of errors) {
      const record = this.asRecord(entry);
      const field = record?.['name'] ?? record?.['field'] ?? record?.['propertyName'];
      const msg = record?.['description'] ?? record?.['message'] ?? record?.['errorCode'];
      if (typeof field === 'string' && typeof msg === 'string' && field.trim().length > 0) {
        result[field.trim()] = msg.trim();
      }
    }
    return Object.keys(result).length > 0 ? result : undefined;
  }

  private asRecord(value: unknown): Record<string, unknown> | null {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return null;
  }

  private buildUrl(suffix = ''): string {
    const base = trimTrailingSlashes(this.apiBaseUrl.trim());
    const path = suffix ? `api/v1/contact/${suffix}` : 'api/v1/contact';
    return base ? `${base}/${path}` : `/${path}`;
  }

  private buildLocaleHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Accept-Language': this.i18n.currentLang(),
    });
  }

  private buildContext(): HttpContext {
    return new HttpContext().set(SKIP_GLOBAL_RESILIENCE_HANDLING, true);
  }
}
