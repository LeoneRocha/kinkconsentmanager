import { InjectionToken } from '@angular/core';
import { ChecklistVersionType, isChecklistVersionType } from '../models/enums';
import type { ChecklistCatalogRequest } from '../models/checklist-catalog-request.model';

/** Caminho do catálogo da versão Mínima (`checklist-v1.json`). */
const MINIMAL_CATALOG_PATH = 'assets/schemas/checklist-v1.json';

/** Caminho do catálogo da versão Completa (`checklist-v1-complete.json`). */
const COMPLETE_CATALOG_PATH = 'assets/schemas/checklist-v1-complete.json';

/**
 * Registro puro versão do checklist -> arquivo de catálogo. Cada versão tem o seu próprio arquivo:
 * `UserCustom`/`TemplateCustom` não têm arquivo estático (vêm do `SchemaJson` do modelo).
 */
export const CHECKLIST_CATALOG_BY_VERSION: Readonly<Record<ChecklistVersionType, string | null>> = {
  [ChecklistVersionType.Minimal]: MINIMAL_CATALOG_PATH,
  [ChecklistVersionType.Complete]: COMPLETE_CATALOG_PATH,
  [ChecklistVersionType.UserCustom]: null,
  [ChecklistVersionType.TemplateCustom]: null,
};

/**
 * Edições que o app sabe preencher hoje (Mínima e Completa). Separado de `CHECKLIST_CATALOG_BY_VERSION`: uma edição só
 * é preenchível quando o carregamento do catálogo por edição, o restore e o autosave a suportam. `UserCustom` e
 * `TemplateCustom` não têm catálogo estático e continuam fora.
 */
export const FILLABLE_CHECKLIST_VERSIONS: readonly ChecklistVersionType[] = [
  ChecklistVersionType.Minimal,
  ChecklistVersionType.Complete,
];

/** Indica se o app consegue preencher a edição (tem catálogo e carrega por edição); valor desconhecido nunca é preenchível. */
export function isFillableVersion(
  versionType: ChecklistVersionType,
  fillable: readonly ChecklistVersionType[] = FILLABLE_CHECKLIST_VERSIONS,
): boolean {
  return fillable.includes(versionType) && resolveCatalogPath(versionType) !== null;
}

/**
 * Edições preenchíveis injetáveis; o padrão é `FILLABLE_CHECKLIST_VERSIONS`. Os testes e o B3 sobrescrevem o token
 * em vez de alterar o registro compartilhado.
 */
export const CHECKLIST_FILLABLE_VERSIONS = new InjectionToken<readonly ChecklistVersionType[]>(
  'CHECKLIST_FILLABLE_VERSIONS',
  { providedIn: 'root', factory: () => FILLABLE_CHECKLIST_VERSIONS },
);

/** Chave i18n (common) do nome curto da edição preenchível, para usar dentro de frases; a Mínima é o 0, por isso a comparação é pelo valor. */
export function editionNameKey(versionType: ChecklistVersionType): string {
  return versionType === ChecklistVersionType.Complete
    ? 'checklistEditionShortComplete'
    : 'checklistEditionShortMinimal';
}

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

/**
 * Pedido de catálogo da edição: Mínima (ou edição sem arquivo de catálogo) mantém o request base, sem `versionType`;
 * as demais acrescentam o `versionType` para escolher o arquivo. O 0 (Mínima) é tratado explicitamente, nunca por checagem falsy.
 */
export function buildCatalogRequestForVersion(
  base: ChecklistCatalogRequest,
  versionType: ChecklistVersionType,
): ChecklistCatalogRequest {
  if (versionType === ChecklistVersionType.Minimal || resolveCatalogPath(versionType) === null) {
    return base;
  }
  return { ...base, versionType };
}
