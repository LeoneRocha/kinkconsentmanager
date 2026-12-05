import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, throwError } from 'rxjs';
import { ApiServiceResponse, UpsertUserProfileRequest, UserProfileDto } from '../models';
import { trimTrailingSlashes } from '../utils/url-path.helpers';
import { API_BASE_URL } from './base-data.service';
import { I18nService } from './i18n.service';

/**
 * Serviço HTTP do perfil do usuário autenticado em `/api/v1/profile`.
 */
@Injectable({ providedIn: 'root' })
export class ProfileApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly i18n = inject(I18nService);

  /**
   * Obtém o perfil da conta; retorna `null` quando HTTP 404 (ainda não criado).
   */
  getProfile(): Observable<UserProfileDto | null> {
    return this.http
      .get<ApiServiceResponse<UserProfileDto>>(this.buildUrl(), {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => this.unwrapProfileResponse(response)),
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            return of(null);
          }
          return throwError(() => error);
        }),
      );
  }

  /**
   * Cria ou atualiza o perfil do usuário autenticado.
   */
  upsertProfile(payload: UpsertUserProfileRequest): Observable<UserProfileDto> {
    return this.http
      .put<ApiServiceResponse<UserProfileDto>>(this.buildUrl(), payload, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(map((response) => this.unwrapProfileResponse(response)));
  }

  private unwrapProfileResponse(response: ApiServiceResponse<UserProfileDto>): UserProfileDto {
    if (!response?.data) {
      throw new Error('Profile API response missing data.');
    }
    return response.data;
  }

  private buildUrl(): string {
    return `${trimTrailingSlashes(this.apiBaseUrl)}/api/v1/profile`;
  }

  private buildLocaleHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Accept-Language': this.i18n.currentLang(),
    });
  }
}
