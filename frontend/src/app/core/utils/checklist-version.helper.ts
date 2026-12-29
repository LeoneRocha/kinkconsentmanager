import { InjectionToken } from '@angular/core';
import { ChecklistVersionType, isChecklistVersionType } from '../models/enums';
import type { ChecklistCatalogRequest } from '../models/checklist-catalog-request.model';

/** Caminho do catálogo da versão Mínima (`checklist-v1.json`). */
const MINIMAL_CATALOG_PATH = 'assets/schemas/checklist-v1.json';

/** Caminho do catálogo da versão Completa (`checklist-v1-complete.json`). */
const COMPLETE_CATALOG_PATH = 'assets/schemas/checklist-v1-complete.json';

/**
 * Registro puro versão do checklist -> arquivo de catálogo. Mínima e Completa têm arquivo próprio;
 * a Simplificada reutiliza o da Completa (a projeção fica no carregamento). `UserCustom`/`TemplateCustom`
 * não têm arquivo estático (vêm do `SchemaJson` do modelo).
 */
export const CHECKLIST_CATALOG_BY_VERSION: Readonly<Record<ChecklistVersionType, string | null>> = {
  [ChecklistVersionType.Minimal]: MINIMAL_CATALOG_PATH,
  [ChecklistVersionType.Complete]: COMPLETE_CATALOG_PATH,
  [ChecklistVersionType.UserCustom]: null,
  [ChecklistVersionType.TemplateCustom]: null,
  [ChecklistVersionType.Simplified]: COMPLETE_CATALOG_PATH,
};

/**
 * Edições que o app sabe preencher hoje (Mínima, Completa e Simplificada). Separado de `CHECKLIST_CATALOG_BY_VERSION`:
 * uma edição só é preenchível quando o carregamento do catálogo por edição, o restore e o autosave a suportam.
 * `UserCustom` e `TemplateCustom` não têm catálogo estático e continuam fora.
 */
export const FILLABLE_CHECKLIST_VERSIONS: readonly ChecklistVersionType[] = [
  ChecklistVersionType.Minimal,
  ChecklistVersionType.Complete,
  ChecklistVersionType.Simplified,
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

/** Chaves i18n (common) do nome curto das edições preenchíveis, para usar dentro de frases. */
const EDITION_SHORT_NAME_KEYS: Readonly<Partial<Record<ChecklistVersionType, string>>> = {
  [ChecklistVersionType.Minimal]: 'checklistEditionShortMinimal',
  [ChecklistVersionType.Complete]: 'checklistEditionShortComplete',
  [ChecklistVersionType.Simplified]: 'checklistEditionShortSimplified',
};

/**
 * Chave i18n (common) do nome curto da edição preenchível. A Mínima é o 0, por isso a busca é pelo valor;
 * edição sem chave própria cai no nome da Mínima, como no mapa binário anterior.
 */
export function editionNameKey(versionType: ChecklistVersionType): string {
  return EDITION_SHORT_NAME_KEYS[versionType] ?? 'checklistEditionShortMinimal';
}

/**
 * Trocas que mantêm as respostas. O número da edição não indica ordem (4 não é maior que 1).
 * Espelha `ChecklistVersionTransitions` do backend.
 */
export function isEditionUpgrade(from: ChecklistVersionType, to: ChecklistVersionType): boolean {
  return (
    to === ChecklistVersionType.Complete &&
    (from === ChecklistVersionType.Minimal || from === ChecklistVersionType.Simplified)
  );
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
 * Completa e Simplificada acrescentam o `versionType` para escolher o arquivo. O 0 (Mínima) é tratado explicitamente,
 * nunca por checagem falsy; o 4 (Simplificada) também vai no pedido.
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
