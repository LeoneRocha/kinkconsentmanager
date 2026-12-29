import { ChecklistSchema, GroupDefinition, ItemDefinition, ResolvedPreviewTexts } from '../models';
import { ChecklistVersionType } from '../models/enums/checklist-version-type';
import { sortGroupsForLanguage } from './group-order.helpers';

/** Ordem das perguntas dentro do grupo: pelo rótulo no idioma ou pelo `order` do catálogo. */
export type QuestionSortMode = 'alphabetical' | 'numeric';

/** Idioma e rótulos exibidos, necessários para a ordem alfabética. */
export interface ChecklistOrderingContext {
  readonly locale: string;
  /** Rótulo exibido por `id` da pergunta. */
  readonly itemLabels: Readonly<Record<string, string>>;
}

/** Mínimo que uma pergunta precisa expor para ser ordenada. */
type OrderableItem = Pick<ItemDefinition, 'id' | 'order' | 'languageStringKey'>;

/** Edições base (Mínima, Completa e Simplificada), ordenadas em ordem alfabética; as demais seguem o `order` gravado por quem as montou. */
const ALPHABETICAL_VERSIONS: ReadonlySet<ChecklistVersionType> = new Set([
  ChecklistVersionType.Minimal,
  ChecklistVersionType.Complete,
  ChecklistVersionType.Simplified,
]);

/** Um `Intl.Collator` por idioma: criá-lo a cada comparação é caro. */
const collators = new Map<string, Intl.Collator>();

/** Comparador do idioma, sem diferenciar maiúsculas nem acentos e com números por valor. */
function collatorFor(locale: string): Intl.Collator {
  let collator = collators.get(locale);
  if (!collator) {
    collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
    collators.set(locale, collator);
  }
  return collator;
}

/** Modo de ordem das perguntas pela edição; schema sem edição é Mínima (0 é valor válido). */
export function resolveQuestionSortMode(
  schema: Pick<ChecklistSchema, 'versionType'>,
): QuestionSortMode {
  return ALPHABETICAL_VERSIONS.has(schema.versionType ?? ChecklistVersionType.Minimal)
    ? 'alphabetical'
    : 'numeric';
}

/** Rótulo traduzido da pergunta; `null` quando não há tradução (o fallback é a própria `languageStringKey`). */
function translatedLabel(
  item: OrderableItem,
  context: ChecklistOrderingContext | undefined,
): string | null {
  if (!context || !Object.hasOwn(context.itemLabels, item.id)) {
    return null;
  }
  const label = context.itemLabels[item.id];
  return label && label !== item.languageStringKey ? label : null;
}

/**
 * Ordena as perguntas de um grupo. No modo alfabético, perguntas sem tradução vão ao fim, pelo `order`; sem nenhuma
 * tradução, fica a ordem numérica. Empates seguem o `order` e depois a posição. Não altera a lista recebida e devolve a
 * mesma referência quando a ordem não muda.
 */
export function sortItemsForLanguage<T extends OrderableItem>(
  items: readonly T[],
  mode: QuestionSortMode,
  context: ChecklistOrderingContext | undefined,
): readonly T[] {
  const entries = items.map((item, position) => ({
    item,
    position,
    label: mode === 'alphabetical' ? translatedLabel(item, context) : null,
  }));
  const collator = context ? collatorFor(context.locale) : null;
  entries.sort((a, b) => {
    if (a.label !== null && b.label !== null && collator) {
      const byLabel = collator.compare(a.label, b.label);
      if (byLabel !== 0) {
        return byLabel;
      }
    } else if (a.label !== b.label) {
      return a.label === null ? 1 : -1;
    }
    return a.item.order - b.item.order || a.position - b.position;
  });
  const sorted = entries.map((entry) => entry.item);
  return sorted.every((item, index) => item === items[index]) ? items : sorted;
}

/** Ordena as perguntas de cada grupo, mantendo a referência dos grupos (e da lista) que não mudam. */
function sortGroupItems(
  groups: readonly GroupDefinition[],
  mode: QuestionSortMode,
  context: ChecklistOrderingContext | undefined,
): readonly GroupDefinition[] {
  const sorted = groups.map((group) => {
    const items = sortItemsForLanguage(group.items, mode, context);
    return items === group.items ? group : { ...group, items };
  });
  return sorted.every((group, index) => group === groups[index]) ? groups : sorted;
}

/** Devolve o schema com as perguntas na ordem da edição e do idioma; a mesma referência quando nada muda. */
export function sortSchemaItemsForLanguage(
  schema: ChecklistSchema,
  context: ChecklistOrderingContext | undefined,
): ChecklistSchema {
  const groups = sortGroupItems(schema.groups, resolveQuestionSortMode(schema), context);
  return groups === schema.groups ? schema : { ...schema, groups };
}

/** Contexto de ordenação a partir dos textos resolvidos; `undefined` quando eles não informam o idioma. */
function orderingContextFromTexts(
  texts: ResolvedPreviewTexts,
): ChecklistOrderingContext | undefined {
  if (!texts.locale) {
    return undefined;
  }
  const itemLabels = Object.fromEntries(
    Object.entries(texts.items).map(([id, text]) => [id, text.label]),
  );
  return { locale: texts.locale, itemLabels };
}

/** Grupos e perguntas na ordem de exibição, para a prévia e as exportações. */
export function orderGroupsForTexts(
  schema: ChecklistSchema,
  texts: ResolvedPreviewTexts,
): readonly GroupDefinition[] {
  const groups = sortGroupsForLanguage<GroupDefinition>(
    schema.groups,
    schema.versionType,
    texts.groupOrders,
  );
  return sortGroupItems(groups, resolveQuestionSortMode(schema), orderingContextFromTexts(texts));
}
