import { ChecklistVersionType } from './enums/checklist-version-type';

/**
 * Origens possíveis do catálogo do checklist. Hoje só `static` possui adapter registrado.
 */
export type ChecklistCatalogSource = 'static' | 'api' | 'blob' | 'cdn';

/**
 * Pedido de carga do catálogo: versão do schema, origem, referência opcional (caminho, endpoint ou URL) e,
 * opcionalmente, a versão do checklist (`versionType`), que escolhe o arquivo de catálogo. Ausente = Mínima.
 */
export interface ChecklistCatalogRequest {
  readonly version: string;
  readonly source: ChecklistCatalogSource;
  readonly reference?: string;
  readonly versionType?: ChecklistVersionType;
}
