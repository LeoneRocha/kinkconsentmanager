import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { RawChecklistCatalog } from '../../models/checklist-catalog.raw.model';
import {
  ChecklistCatalogRequest,
  ChecklistCatalogSource,
} from '../../models/checklist-catalog-request.model';

export type { ChecklistCatalogRequest, ChecklistCatalogSource };

/**
 * Contrato de um adapter de catálogo. Devolve o JSON cru; normalização e validação são do orquestrador.
 */
export interface ChecklistCatalogAdapter {
  /** Origem de catálogo atendida pelo adapter. */
  readonly kind: ChecklistCatalogSource;
  /** Carrega o catálogo cru para o pedido informado. */
  load(request: ChecklistCatalogRequest): Observable<RawChecklistCatalog>;
}

/**
 * Multi-provider com os adapters de catálogo disponíveis.
 */
export const CHECKLIST_CATALOG_ADAPTERS = new InjectionToken<readonly ChecklistCatalogAdapter[]>(
  'CHECKLIST_CATALOG_ADAPTERS',
);

/**
 * Request padrão do catálogo, configurado em `app.config.ts`.
 */
export const DEFAULT_CHECKLIST_CATALOG_REQUEST: ChecklistCatalogRequest = Object.freeze({
  version: '3.1',
  source: 'static',
});

/** Token do pedido padrão de catálogo; por padrão usa `DEFAULT_CHECKLIST_CATALOG_REQUEST`. */
export const CHECKLIST_CATALOG_DEFAULT_REQUEST = new InjectionToken<ChecklistCatalogRequest>(
  'CHECKLIST_CATALOG_DEFAULT_REQUEST',
  { providedIn: 'root', factory: () => DEFAULT_CHECKLIST_CATALOG_REQUEST },
);
