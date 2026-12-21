import { ChecklistVersionType, isChecklistVersionType } from '../models/enums';

/** Caminho do catálogo da versão Mínima (`checklist-v1.json`). */
const MINIMAL_CATALOG_PATH = 'assets/schemas/checklist-v1.json';

/**
 * Registro puro versão do checklist -> arquivo de catálogo. Cada versão tem o seu próprio arquivo:
 * a Completa ainda não tem arquivo (vem na Etapa 3) e `UserCustom`/`TemplateCustom` são reservadas.
 */
export const CHECKLIST_CATALOG_BY_VERSION: Readonly<Record<ChecklistVersionType, string | null>> = {
  [ChecklistVersionType.Minimal]: MINIMAL_CATALOG_PATH,
  [ChecklistVersionType.Complete]: null,
  [ChecklistVersionType.UserCustom]: null,
  [ChecklistVersionType.TemplateCustom]: null,
};

/** Devolve o caminho do catálogo da versão, ou `null` quando não há arquivo (versão sem catálogo ou desconhecida). */
export function resolveCatalogPath(versionType: ChecklistVersionType): string | null {
  return Object.hasOwn(CHECKLIST_CATALOG_BY_VERSION, versionType)
    ? CHECKLIST_CATALOG_BY_VERSION[versionType]
    : null;
}

/** Ausência (rascunho antigo, JSON sem o campo) é Mínima; nunca usar checagem falsy. */
export function resolveVersionType(raw: unknown): ChecklistVersionType | null {
  if (raw === null || raw === undefined) {
    return ChecklistVersionType.Minimal;
  }
  return isChecklistVersionType(raw) ? raw : null; // null = valor desconhecido: recusar na entrada
}
