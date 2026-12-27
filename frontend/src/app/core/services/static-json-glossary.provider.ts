import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, shareReplay, throwError } from 'rxjs';
import { GlossaryCatalogSchema } from '../models/glossary.model';
import type { GlossaryCatalogProvider } from './glossary-catalog.provider';

/** Caminho estático padrão do catálogo do Glossário na Fase 1. */
export const GLOSSARY_CATALOG_URL = './assets/schemas/glossary-v1.json';

/**
 * Implementação Fase 1 do provedor de catálogo do Glossário via JSON estático com cache em memória.
 */
@Injectable({ providedIn: 'root' })
export class StaticJsonGlossaryProvider implements GlossaryCatalogProvider {
  private readonly http = inject(HttpClient);
  private catalogCache$: Observable<GlossaryCatalogSchema> | null = null;

  loadCatalog(): Observable<GlossaryCatalogSchema> {
    if (!this.catalogCache$) {
      this.catalogCache$ = this.http.get<GlossaryCatalogSchema>(GLOSSARY_CATALOG_URL).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
        catchError((error: unknown) => {
          // Limpa o cache em caso de falha para permitir novas tentativas de carregamento.
          this.catalogCache$ = null;
          return throwError(() => error);
        }),
      );
    }
    return this.catalogCache$;
  }
}
