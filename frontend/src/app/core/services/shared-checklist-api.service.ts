import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import {
  ANSWERS_FORMAT_HEADER_NAME,
  ANSWERS_FORMAT_PUBLIC_VALUE,
  ApiServiceResponse,
  SharedChecklistPublicDto,
} from '../models';
import { trimTrailingSlashes } from '../utils/url-path.helpers';
import { API_BASE_URL } from './base-data.service';
import { I18nService } from './i18n.service';

/**
 * Serviço HTTP público para consulta Zero-PII de checklists compartilhados por token GUID.
 */
@Injectable({ providedIn: 'root' })
export class SharedChecklistApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly i18n = inject(I18nService);

  /**
   * Obtém o checklist compartilhado correspondente ao token público informado.
   */
  getSharedChecklist(token: string): Observable<SharedChecklistPublicDto> {
    return this.http
      .get<ApiServiceResponse<SharedChecklistPublicDto>>(this.buildSharedUrl(token), {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(map((response) => this.unwrapSharedResponse(response)));
  }

  /** Monta a URL pública do checklist compartilhado, codificando o token. */
  private buildSharedUrl(token: string): string {
    const base = trimTrailingSlashes(this.apiBaseUrl.trim());
    const path = `api/v1/shared-checklists/${encodeURIComponent(token)}`;
    return base ? `${base}/${path}` : `/${path}`;
  }

  /** Monta os cabeçalhos de idioma (`Accept-Language`) e de formato das respostas. */
  private buildLocaleHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Accept-Language': this.i18n.currentLang(),
      [ANSWERS_FORMAT_HEADER_NAME]: ANSWERS_FORMAT_PUBLIC_VALUE,
    });
  }

  /** Extrai o DTO público do envelope da API; lança erro quando o payload é inválido. */
  private unwrapSharedResponse(
    response: ApiServiceResponse<SharedChecklistPublicDto>,
  ): SharedChecklistPublicDto {
    if (response?.data && typeof response.data.answersJson === 'string') {
      return response.data;
    }
    throw new Error('Invalid shared checklist response payload.');
  }
}
