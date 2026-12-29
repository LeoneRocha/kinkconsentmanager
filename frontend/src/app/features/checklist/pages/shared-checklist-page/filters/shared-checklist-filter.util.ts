import {
  ChecklistSchema,
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  resolveOrderedScales,
} from '../../../../../core/models';
import { ChecklistQuestionType } from '../../../../../core/models/enums';
import {
  SharedChecklistFilterInput,
  SharedFilterRoleScope,
  SharedFilteredView,
  SharedScaleFilterId,
} from './shared-checklist-filter.model';

/** Normaliza texto para busca sem acentos, case-insensitive e sem espaços nas pontas. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Avalia se um item casa com o conjunto de escalas selecionado.
 * `NotApplicable` vale 0 e é tratado como resposta válida; ausência é checada por `=== undefined`.
 */
export function matchesItemScaleFilter(
  item: ItemDefinition,
  group: GroupDefinition,
  answer: ItemResponseValue | undefined,
  scaleIds: ReadonlySet<SharedScaleFilterId>,
  roleScope: SharedFilterRoleScope = 'any',
): boolean {
  if (scaleIds.size === 0) {
    return true;
  }

  // D2: perguntas sem escala (inclusive com recusa/optOut) são ocultadas quando há filtro de escala.
  if (item.type !== ChecklistQuestionType.ScaleMatrix) {
    return false;
  }

  const isDualRole = item.dualRole ?? group.defaultDualRole;
  let values: readonly (SharedScaleFilterId | undefined)[];

  switch (roleScope) {
    case 'primary':
      values = [answer?.primaryScale];
      break;
    case 'secondary':
      values = isDualRole ? [answer?.secondaryScale] : [];
      break;
    case 'any':
    default:
      values = isDualRole ? [answer?.primaryScale, answer?.secondaryScale] : [answer?.primaryScale];
      break;
  }

  return values.some((value) =>
    value === undefined ? scaleIds.has('not_answered') : scaleIds.has(value),
  );
}

function doesGroupMatchQuery(
  group: GroupDefinition,
  texts: ResolvedPreviewTexts | null,
  normalizedQuery: string,
  matchCategory: boolean,
): boolean {
  if (!matchCategory || normalizedQuery.length === 0) {
    return false;
  }
  const groupTitle = texts?.groups[group.id]?.title ?? group.id;
  return normalizeSearchText(groupTitle).includes(normalizedQuery);
}

function doesItemMatchQuery(
  item: ItemDefinition,
  texts: ResolvedPreviewTexts | null,
  normalizedQuery: string,
  groupMatches: boolean,
): boolean {
  if (normalizedQuery.length === 0 || groupMatches) {
    return true;
  }
  const itemLabel = texts?.items[item.id]?.label ?? item.id;
  return normalizeSearchText(itemLabel).includes(normalizedQuery);
}

/**
 * Deriva uma visão filtrada do checklist sem mutar o schema nem as respostas originais.
 * Sem filtros ativos, devolve o mesmo objeto `schema` por referência.
 */
export function filterSharedChecklist(input: SharedChecklistFilterInput): SharedFilteredView {
  const {
    schema,
    answers,
    texts,
    scaleIds,
    query,
    roleScope = 'any',
    matchCategory = true,
  } = input;

  if (!schema) {
    return {
      schema: null,
      shownCount: 0,
      totalCount: 0,
      isFiltered: false,
    };
  }

  const totalCount = schema.groups.reduce((acc, group) => acc + group.items.length, 0);
  const normalizedQuery = normalizeSearchText(query);
  const isFiltered = scaleIds.size > 0 || normalizedQuery.length > 0;

  if (!isFiltered) {
    return {
      schema,
      shownCount: totalCount,
      totalCount,
      isFiltered: false,
    };
  }

  const filteredGroups: GroupDefinition[] = [];
  let shownCount = 0;

  for (const group of schema.groups) {
    const groupMatches = doesGroupMatchQuery(group, texts, normalizedQuery, matchCategory);
    const filteredItems = group.items.filter(
      (item) =>
        doesItemMatchQuery(item, texts, normalizedQuery, groupMatches) &&
        matchesItemScaleFilter(item, group, answers[item.id], scaleIds, roleScope),
    );

    if (filteredItems.length > 0) {
      filteredGroups.push({
        ...group,
        items: filteredItems,
      });
      shownCount += filteredItems.length;
    }
  }

  return {
    schema: {
      ...schema,
      groups: filteredGroups,
    },
    shownCount,
    totalCount,
    isFiltered: true,
  };
}

/** Soma o item em cada escala (chave de `unitSets`) com a qual ele casa. */
function addItemToScaleCounts(
  counts: Map<SharedScaleFilterId, number>,
  unitSets: ReadonlyMap<SharedScaleFilterId, ReadonlySet<SharedScaleFilterId>>,
  item: ItemDefinition,
  group: GroupDefinition,
  answer: ItemResponseValue | undefined,
  roleScope: SharedFilterRoleScope,
): void {
  for (const [key, singleSet] of unitSets) {
    if (matchesItemScaleFilter(item, group, answer, singleSet, roleScope)) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
}

/**
 * Conta quantos itens casam com cada escala (e `'not_answered'`),
 * usando a mesma regra de busca e papéis do filtro.
 */
export function countItemsByScale(
  schema: ChecklistSchema | null,
  answers: Readonly<Record<string, ItemResponseValue>>,
  texts: ResolvedPreviewTexts | null,
  query: string,
  roleScope: SharedFilterRoleScope = 'any',
  matchCategory = true,
): ReadonlyMap<SharedScaleFilterId, number> {
  const counts = new Map<SharedScaleFilterId, number>();
  if (!schema) {
    return counts;
  }

  const orderedScales = resolveOrderedScales(schema.scales);
  const filterKeys: SharedScaleFilterId[] = orderedScales.map((scale) => scale.id);
  filterKeys.push('not_answered');

  for (const key of filterKeys) {
    counts.set(key, 0);
  }

  const normalizedQuery = normalizeSearchText(query);
  const unitSets = new Map<SharedScaleFilterId, ReadonlySet<SharedScaleFilterId>>();
  for (const key of filterKeys) {
    unitSets.set(key, new Set<SharedScaleFilterId>([key]));
  }

  for (const group of schema.groups) {
    const groupMatches = doesGroupMatchQuery(group, texts, normalizedQuery, matchCategory);
    for (const item of group.items) {
      if (!doesItemMatchQuery(item, texts, normalizedQuery, groupMatches)) {
        continue;
      }

      addItemToScaleCounts(counts, unitSets, item, group, answers[item.id], roleScope);
    }
  }

  return counts;
}
