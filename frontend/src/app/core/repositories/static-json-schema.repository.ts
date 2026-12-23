import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ChecklistSchema } from '../models';
import { ChecklistVersionType } from '../models/enums';
import { ChecklistCatalogService } from '../services/checklist-catalog.service';
import { buildCatalogRequestForVersion } from '../utils/checklist-version.helper';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from './catalog-adapters/catalog-adapter.contract';
import { ISchemaRepository } from './schema.repository';

/** Alias legado da versão padrão, tratado como pedido sem versão. */
const LEGACY_DEFAULT_VERSION = 'v1';

/**
 * Fachada de compatibilidade: delega ao `ChecklistCatalogService` até os consumidores migrarem.
 * O fetch do asset estático vive no `StaticJsonCatalogAdapter`.
 */
@Injectable({ providedIn: 'root' })
export class StaticJsonSchemaRepository implements ISchemaRepository {
  private readonly catalog = inject(ChecklistCatalogService);
  /** Origem e versão usadas quando a versão pedida é o alias legado ou está ausente. */
  private readonly defaultRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);

  /**
   * Carrega o catálogo pelo orquestrador, da edição pedida (padrão Mínima). A versão legada `v1` (ou ausente) usa o
   * request padrão.
   */
  getChecklistSchema(
    version?: string,
    versionType: ChecklistVersionType = ChecklistVersionType.Minimal,
  ): Observable<ChecklistSchema> {
    const requested = version?.trim();
    if (!requested || requested === LEGACY_DEFAULT_VERSION) {
      return this.catalog.load(buildCatalogRequestForVersion(this.defaultRequest, versionType));
    }
    return this.catalog.load(
      buildCatalogRequestForVersion({ ...this.defaultRequest, version: requested }, versionType),
    );
  }
}
