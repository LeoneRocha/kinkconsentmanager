import { ChecklistSchema, GroupDefinition } from '../models';
import { ChecklistOrderGroupType } from '../models/enums/checklist-order-group-type';
import { ChecklistVersionType } from '../models/enums/checklist-version-type';

/** Número de ordem por idioma (`orderLanguage`) indexado pelo `id` do grupo; só grupos que o definem. */
export type GroupOrderLanguageMap = Readonly<Record<string, number>>;

/** Mínimo que um grupo precisa expor para ser ordenado. */
interface OrderableGroup {
  readonly id: string;
  readonly order: number;
  readonly orderGroup?: ChecklistOrderGroupType;
}

/** Linhas agrupadas de exportação; só o `groupId` importa para a ordem. */
interface GroupedRowsLike {
  readonly groupId: string;
}

/** Checklist gerado pelo usuário não usa a ordem por idioma, só o `order` do catálogo. */
function usesLanguageOrder(versionType: ChecklistVersionType | undefined): boolean {
  return versionType !== ChecklistVersionType.UserCustom;
}

/**
 * Ordem efetiva de um grupo: o `orderLanguage` do idioma atual, se definido (número finito);
 * senão, o `order` do catálogo. `UserCustom` usa só o `order`.
 */
export function resolveGroupOrder(
  group: OrderableGroup,
  versionType: ChecklistVersionType | undefined,
  orderLanguageById: GroupOrderLanguageMap | undefined,
): number {
  if (!usesLanguageOrder(versionType) || !orderLanguageById) {
    return group.order;
  }
  const languageOrder = Object.hasOwn(orderLanguageById, group.id)
    ? orderLanguageById[group.id]
    : undefined;
  return typeof languageOrder === 'number' && Number.isFinite(languageOrder)
    ? languageOrder
    : group.order;
}

/** Posição do grupo de ordenação; sem o campo (schema não normalizado), vale como escala. */
function orderGroupRank(group: OrderableGroup): number {
  return group.orderGroup ?? ChecklistOrderGroupType.ScaleChoice;
}

/**
 * Devolve uma cópia dos grupos ordenada pelo grupo de ordenação (`orderGroup`, em todas as edições) e, dentro
 * dele, pela ordem efetiva (`resolveGroupOrder`). Desempate estável pelo `order` do catálogo e, por fim, pela posição original.
 */
export function sortGroupsForLanguage<T extends OrderableGroup>(
  groups: readonly T[],
  versionType: ChecklistVersionType | undefined,
  orderLanguageById: GroupOrderLanguageMap | undefined,
): T[] {
  const hasLanguageOrder =
    usesLanguageOrder(versionType) &&
    groups.some(
      (group) => resolveGroupOrder(group, versionType, orderLanguageById) !== group.order,
    );
  return groups
    .map((group, position) => ({
      group,
      // Sem número por idioma, vale a ordem em que o catálogo entregou os grupos (já ordenada por `order`).
      effective: hasLanguageOrder
        ? resolveGroupOrder(group, versionType, orderLanguageById)
        : position,
      position,
    }))
    .sort(
      (a, b) =>
        orderGroupRank(a.group) - orderGroupRank(b.group) ||
        a.effective - b.effective ||
        a.group.order - b.group.order ||
        a.position - b.position,
    )
    .map((entry) => entry.group);
}

/**
 * Devolve o schema com os grupos na ordem do idioma. Mantém a mesma referência quando a ordem
 * não muda, para não invalidar quem depende do schema.
 */
export function sortSchemaGroupsForLanguage(
  schema: ChecklistSchema,
  orderLanguageById: GroupOrderLanguageMap | undefined,
): ChecklistSchema {
  const sorted = sortGroupsForLanguage<GroupDefinition>(
    schema.groups,
    schema.versionType,
    orderLanguageById,
  );
  const unchanged = sorted.every((group, index) => group === schema.groups[index]);
  return unchanged ? schema : { ...schema, groups: sorted };
}

/**
 * Reordena grupos de linhas de exportação pela ordem do idioma, usando os grupos do schema.
 * Se algum grupo das linhas não existir no schema, mantém a ordem recebida.
 */
export function orderGroupedRowsForLanguage<T extends GroupedRowsLike>(
  groupedRows: readonly T[],
  schema: ChecklistSchema | undefined,
  orderLanguageById: GroupOrderLanguageMap | undefined,
): readonly T[] {
  if (!schema) {
    return groupedRows;
  }
  const schemaGroups = new Map(schema.groups.map((group) => [group.id, group]));
  const entries: { readonly grouped: T; readonly group: GroupDefinition }[] = [];
  for (const grouped of groupedRows) {
    const group = schemaGroups.get(grouped.groupId);
    if (!group) {
      return groupedRows;
    }
    entries.push({ grouped, group });
  }
  const orderedGroups = sortGroupsForLanguage(
    entries.map((entry) => entry.group),
    schema.versionType,
    orderLanguageById,
  );
  const byGroupId = new Map(entries.map((entry) => [entry.group.id, entry.grouped]));
  return orderedGroups.map((group) => byGroupId.get(group.id) as T);
}
