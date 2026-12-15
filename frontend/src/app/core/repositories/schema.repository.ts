import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { ChecklistSchema } from '../models';

/**
 * Contrato para carregar o schema do checklist independentemente da origem.
 * É uma fachada de compatibilidade sobre o `ChecklistCatalogService`; os consumidores migram para o orquestrador depois.
 */
export interface ISchemaRepository {
  getChecklistSchema(version?: string): Observable<ChecklistSchema>;
}

/** Token que desacopla os consumidores das implementações concretas do repositório de schema. */
export const SCHEMA_REPOSITORY_TOKEN = new InjectionToken<ISchemaRepository>('ISchemaRepository');
