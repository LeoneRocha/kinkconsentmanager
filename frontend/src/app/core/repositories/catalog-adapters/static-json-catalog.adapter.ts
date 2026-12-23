import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { RawChecklistCatalog } from '../../models/checklist-catalog.raw.model';
import { ChecklistVersionType } from '../../models/enums/checklist-version-type';
import { resolveCatalogPath } from '../../utils/checklist-version.helper';
import { ChecklistCatalogAdapter, ChecklistCatalogRequest } from './catalog-adapter.contract';

/** Versões de schema servidas pelos assets estáticos (`3.1` vigente, `3.0`, `2.0`, `1.0.0` e `1.1.0` supersedidas e o alias `v1`). */
const STATIC_CATALOG_VERSIONS: ReadonlySet<string> = new Set([
  '1.0.0',
  '1.1.0',
  '2.0',
  '3.0',
  '3.1',
  'v1',
]);

/**
 * Adapter que lê o catálogo estático empacotado em `assets/schemas/`: um arquivo por versão do checklist
 * (`checklist-v1.json` = Mínima, `checklist-v1-complete.json` = Completa), escolhido pelo registro versão → arquivo.
 */
@Injectable({ providedIn: 'root' })
export class StaticJsonCatalogAdapter implements ChecklistCatalogAdapter {
  /** Origem atendida por este adapter. */
  readonly kind = 'static' as const;

  /** Cliente HTTP usado para ler o asset estático. */
  private readonly http = inject(HttpClient);

  /** Lê o catálogo estático cru; falha quando a versão pedida não é servida pelo asset. */
  load(request: ChecklistCatalogRequest): Observable<RawChecklistCatalog> {
    const version = request.version.trim();
    if (!STATIC_CATALOG_VERSIONS.has(version)) {
      return throwError(
        () => new Error(`Static checklist catalog does not provide version "${version}".`),
      );
    }

    const asset = resolveCatalogPath(request.versionType ?? ChecklistVersionType.Minimal);
    if (asset === null) {
      return throwError(
        () =>
          new Error(
            `Static checklist catalog has no file for versionType "${String(request.versionType)}".`,
          ),
      );
    }

    return this.http.get<RawChecklistCatalog>(asset);
  }
}
