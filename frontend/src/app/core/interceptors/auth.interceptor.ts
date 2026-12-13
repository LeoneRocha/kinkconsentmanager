import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_BASE_URL, AuthService } from '../services';
import { trimTrailingSlashes } from '../utils/url-path.helpers';

export const AUTH_RETRY_ATTEMPTED = new HttpContextToken<boolean>(() => false);

const PUBLIC_AUTH_ENDPOINT_REGEX =
  /\/api\/v1\/auth\/(login|register|refresh|activate(?:\/resend)?|password\/(?:forgot|reset)|external\/[a-z]+)(?:\?|$)/i;
const PUBLIC_SHARED_CHECKLIST_REGEX = /\/api\/v1\/shared-checklists\/[^/?#]+(?:\?|$)/i;
const LOGOUT_ENDPOINT_REGEX = /\/api\/v1\/auth\/logout(?:\?|$)/i;

/** 401 de credencial do próprio usuário (senha/ID token externo): renovar o access token não resolve. */
const CREDENTIAL_REJECTED_KEYS: ReadonlySet<string> = new Set([
  'Account.CurrentPasswordInvalid',
  'Auth.ExternalTokenInvalid',
  'Auth.ExternalReauthMismatch',
  'Auth.ExternalReauthExpired',
]);

function isCredentialRejectedError(error: HttpErrorResponse): boolean {
  const body = error.error as Record<string, unknown> | null | undefined;
  return (
    !!body &&
    typeof body === 'object' &&
    !Array.isArray(body) &&
    typeof body['messageKey'] === 'string' &&
    CREDENTIAL_REJECTED_KEYS.has(body['messageKey'])
  );
}

function isStaticAssetUrl(url: string): boolean {
  return url.startsWith('./assets/') || url.startsWith('/assets/') || url.startsWith('assets/');
}

function isTargetApiUrl(url: string, apiBaseUrl: string): boolean {
  if (!url || isStaticAssetUrl(url)) {
    return false;
  }

  const normalizedBase = trimTrailingSlashes(apiBaseUrl.trim());
  if (normalizedBase.length > 0) {
    return (
      url === normalizedBase || url.startsWith(`${normalizedBase}/`) || url.startsWith('/api/')
    );
  }

  return url.startsWith('/api/') || url.startsWith('api/');
}

function isPublicAuthEndpoint(url: string): boolean {
  return PUBLIC_AUTH_ENDPOINT_REGEX.test(url) || PUBLIC_SHARED_CHECKLIST_REGEX.test(url);
}

/**
 * Interceptor HTTP funcional que anexa `Authorization: Bearer` nas chamadas à API configurada
 * e executa renovação transparente deduplicada em `401 Unauthorized` via `AuthService.refreshAccessToken()`.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const apiBaseUrl = inject(API_BASE_URL);

  if (!isTargetApiUrl(req.url, apiBaseUrl) || isPublicAuthEndpoint(req.url)) {
    return next(req);
  }

  const authService = inject(AuthService);

  const currentToken = authService.accessToken();
  const hasBearerCredential = Boolean(currentToken) || req.headers.has('Authorization');
  const outgoingReq =
    currentToken && !req.headers.has('Authorization')
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${currentToken}`,
          },
        })
      : req;

  return next(outgoingReq).pipe(
    catchError((error: unknown) => {
      const isUnauthorized = error instanceof HttpErrorResponse && error.status === 401;
      const alreadyRetried = outgoingReq.context.get(AUTH_RETRY_ATTEMPTED);
      const isLogout = LOGOUT_ENDPOINT_REGEX.test(outgoingReq.url);

      if (
        !isUnauthorized ||
        alreadyRetried ||
        isLogout ||
        !hasBearerCredential ||
        (error instanceof HttpErrorResponse && isCredentialRejectedError(error))
      ) {
        return throwError(() => error);
      }

      return authService.refreshAccessToken().pipe(
        switchMap((newAccessToken) => {
          const retriedReq = outgoingReq.clone({
            setHeaders: {
              Authorization: `Bearer ${newAccessToken}`,
            },
            context: outgoingReq.context.set(AUTH_RETRY_ATTEMPTED, true),
          });
          return next(retriedReq);
        }),
      );
    }),
  );
};
