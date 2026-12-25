import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, throwError } from 'rxjs';
import {
  ApiServiceResponse,
  ChecklistShareDto,
  CloudChecklistDto,
  GenerateChecklistShareRequest,
  StartNewCloudChecklistRequest,
  UpdateChecklistShareMetadataRequest,
  UpsertCloudChecklistRequest,
} from '../models';
import { trimTrailingSlashes } from '../utils/url-path.helpers';
import { API_BASE_URL } from './base-data.service';
import { I18nService } from './i18n.service';

/**
 * Serviço HTTP dedicado à persistência 1:1 do checklist on-line em `/api/v1/checklists/current`.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistCloudApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly i18n = inject(I18nService);

  /**
   * Obtém o checklist salvo na conta do usuário autenticado; retorna `null` quando HTTP 404.
   */
  getCurrentChecklist(): Observable<CloudChecklistDto | null> {
    return this.http
      .get<ApiServiceResponse<CloudChecklistDto>>(this.buildCurrentUrl(), {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => this.unwrapChecklistResponse(response)),
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            return of(null);
          }
          return throwError(() => error);
        }),
      );
  }

  /**
   * Cria ou atualiza o checklist único do usuário na tabela `UserKinkCheclists`.
   */
  upsertCurrentChecklist(payload: UpsertCloudChecklistRequest): Observable<CloudChecklistDto> {
    return this.http
      .put<ApiServiceResponse<CloudChecklistDto>>(this.buildCurrentUrl(), payload, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(map((response) => this.unwrapChecklistResponse(response)));
  }

  /**
   * Exclui de forma idempotente o checklist salvo on-line do usuário autenticado.
   */
  deleteCurrentChecklist(): Observable<boolean> {
    return this.http
      .delete<ApiServiceResponse<boolean>>(this.buildCurrentUrl(), {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(map((response) => Boolean(response?.data ?? true)));
  }

  /**
   * Inicia um novo checklist current.
   * Create vs replace é decisão interna da API conforme o plano do usuário.
   */
  startNewChecklist(payload: StartNewCloudChecklistRequest = {}): Observable<CloudChecklistDto> {
    const body: StartNewCloudChecklistRequest = {
      schemaVersion: payload.schemaVersion,
      versionType: payload.versionType,
      language: payload.language,
    };
    return this.http
      .post<ApiServiceResponse<CloudChecklistDto>>(this.buildCollectionUrl(), body, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(map((response) => this.unwrapChecklistResponse(response)));
  }

  /**
   * Habilita, obtém ou regenera o token GUID de compartilhamento do checklist completo.
   */
  generateShareToken(
    regenerate = false,
    options?: Pick<
      GenerateChecklistShareRequest,
      'expiresPreset' | 'expiresAtUtc' | 'includeProfile' | 'allowPartnerExport'
    >,
  ): Observable<ChecklistShareDto> {
    const body: GenerateChecklistShareRequest = {
      regenerate,
      expiresPreset: options?.expiresPreset,
      expiresAtUtc: options?.expiresAtUtc,
      ...(options?.includeProfile !== undefined ? { includeProfile: options.includeProfile } : {}),
      ...(options?.allowPartnerExport !== undefined
        ? { allowPartnerExport: options.allowPartnerExport }
        : {}),
    };
    return this.http
      .post<ApiServiceResponse<ChecklistShareDto>>(this.buildShareUrl(), body, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(map((response) => this.unwrapShareResponse(response)));
  }

  /**
   * Atualiza rótulo e/ou expiração do link ativo (plano pago).
   */
  updateShareMetadata(payload: UpdateChecklistShareMetadataRequest): Observable<ChecklistShareDto> {
    return this.http
      .patch<ApiServiceResponse<ChecklistShareDto>>(this.buildShareUrl(), payload, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(map((response) => this.unwrapShareResponse(response)));
  }

  /**
   * Revoga de forma idempotente o compartilhamento público do checklist.
   */
  revokeShareToken(): Observable<boolean> {
    return this.http
      .delete<ApiServiceResponse<boolean>>(this.buildShareUrl(), {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(map((response) => Boolean(response?.data ?? true)));
  }

  /** Monta a URL da coleção de checklists a partir da base da API. */
  private buildCollectionUrl(): string {
    const base = trimTrailingSlashes(this.apiBaseUrl.trim());
    const path = 'api/v1/checklists';
    return base ? `${base}/${path}` : `/${path}`;
  }

  /** Monta a URL do checklist `current` do usuário autenticado. */
  private buildCurrentUrl(): string {
    return `${this.buildCollectionUrl()}/current`;
  }

  /** Monta a URL do compartilhamento do checklist `current`. */
  private buildShareUrl(): string {
    return `${this.buildCurrentUrl()}/share`;
  }

  /** Extrai o DTO de compartilhamento do envelope da API; lança erro quando o payload é inválido. */
  private unwrapShareResponse(response: ApiServiceResponse<ChecklistShareDto>): ChecklistShareDto {
    if (response?.data && typeof response.data.shareToken === 'string') {
      return response.data;
    }
    throw new Error('Invalid checklist share response payload.');
  }

  /** Monta o cabeçalho de idioma (`Accept-Language`); o formato das respostas vem do conteúdo (`formatVersion`). */
  private buildLocaleHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Accept-Language': this.i18n.currentLang(),
    });
  }

  /** Extrai o DTO do checklist do envelope da API, garantindo `answersJson` como string; lança erro se inválido. */
  private unwrapChecklistResponse(
    response: ApiServiceResponse<CloudChecklistDto>,
  ): CloudChecklistDto {
    if (response?.data && typeof response.data.id === 'number') {
      return {
        ...response.data,
        answersJson:
          typeof response.data.answersJson === 'string' ? response.data.answersJson : '{}',
      };
    }
    throw new Error('Invalid cloud checklist response payload.');
  }
}
