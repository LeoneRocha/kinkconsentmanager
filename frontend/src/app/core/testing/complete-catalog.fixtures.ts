import { TEST_OPT_OUT_LABELS } from './opt-out-labels.fixtures';
import rawComplete from '../../../assets/schemas/checklist-v1-complete.json';
import rawMinimal from '../../../assets/schemas/checklist-v1.json';
import { ItemResponseValue, OTHER_OPTION_VALUE, ResolvedPreviewTexts } from '../models';
import { ChecklistSchema, ItemDefinition } from '../models/checklist-schema.model';
import { ChecklistQuestionType, ChecklistScaleLevelType } from '../models/enums';
import { normalizeChecklistCatalog } from '../services/checklist-catalog.service';
import { loadLocaleBundle } from './i18n-bundles.fixtures';

/** Quantidades das duas edições, sempre derivadas dos catálogos (incluir ou remover pergunta não exige mudar testes). */
export const COMPLETE_GROUP_COUNT = rawComplete.groups.length;

/** Forma mínima do catálogo bruto usada nas contagens. */
interface CountedCatalog {
  readonly groups: readonly {
    readonly items: readonly { readonly options?: readonly unknown[] }[];
  }[];
}

function countedItems(catalog: CountedCatalog) {
  return catalog.groups.flatMap((group) => group.items);
}

export const COMPLETE_QUESTION_COUNT = countedItems(
  rawComplete as unknown as CountedCatalog,
).length;
export const COMPLETE_OPTION_COUNT = countedItems(rawComplete as unknown as CountedCatalog).flatMap(
  (item) => item.options ?? [],
).length;
export const MINIMAL_QUESTION_COUNT = countedItems(rawMinimal as unknown as CountedCatalog).length;

/** Texto livre usado nas respostas "outro" das fixtures da Completa. */
export const COMPLETE_OTHER_TEXT = 'custom-other-text';

/** Catálogo real da Completa normalizado (grupos e perguntas em ordem do catálogo). */
export function loadCompleteSchema(): ChecklistSchema {
  return normalizeChecklistCatalog(rawComplete);
}

/** Todas as perguntas da Completa, na ordem dos grupos do catálogo. */
export function flattenSchemaItems(schema: ChecklistSchema): readonly ItemDefinition[] {
  return schema.groups.flatMap((group) => [...group.items]);
}

/**
 * Textos de pré-visualização da Completa montados dos bundles reais de i18n do idioma,
 * com `groupOrders` vindo do `orderLanguage` de cada grupo e o `locale` (como o `I18nService` faz no app).
 */
export function buildCompleteTexts(lang: string): ResolvedPreviewTexts {
  const { dict } = loadLocaleBundle(lang);
  const groupOrders: Record<string, number> = {};
  for (const [id, group] of Object.entries(dict.groups)) {
    if (typeof group.orderLanguage === 'number') {
      groupOrders[id] = group.orderLanguage;
    }
  }

  return {
    title: 'Checklist',
    schemaVersionLabel: 'Schema',
    generatedAtLabel: 'Generated',
    generatedAtValue: '2026-12-23 10:00',
    notAnsweredLabel: dict.ui['notAnswered'] ?? 'Not answered',
    otherLabel: dict.ui['otherOptionLabel'] ?? 'Other',
    optOutLabels: TEST_OPT_OUT_LABELS,
    scales: { ...dict.scales },
    roles: { ...dict.roles },
    groups: { ...dict.groups },
    groupOrders,
    locale: lang,
    items: { ...dict.items },
    options: { ...dict.options },
  };
}

/** IDs dos grupos na ordem exibida: `orderGroup` do catálogo e, dentro dele, `orderLanguage` do idioma. */
export function expectedGroupIdsForLanguage(
  schema: ChecklistSchema,
  texts: ResolvedPreviewTexts,
): readonly string[] {
  return [...schema.groups]
    .sort(
      (a, b) =>
        (a.orderGroup ?? 0) - (b.orderGroup ?? 0) ||
        (texts.groupOrders?.[a.id] ?? a.order) - (texts.groupOrders?.[b.id] ?? b.order),
    )
    .map((group) => group.id);
}

/** IDs das perguntas na ordem exibida: grupos do idioma e, em cada um, rótulos em ordem alfabética. */
export function expectedItemIdsForLanguage(
  schema: ChecklistSchema,
  texts: ResolvedPreviewTexts,
): readonly string[] {
  const groups = new Map(schema.groups.map((group) => [group.id, group]));
  return expectedGroupIdsForLanguage(schema, texts).flatMap((groupId) =>
    [...(groups.get(groupId)?.items ?? [])]
      .sort((a, b) =>
        texts.items[a.id].label.localeCompare(texts.items[b.id].label, texts.locale, {
          sensitivity: 'base',
          numeric: true,
        }),
      )
      .map((item) => item.id),
  );
}

/**
 * Resposta para uma pergunta: escala (principal e secundária quando a pergunta tiver dois papéis),
 * escolha única na primeira opção, múltipla escolha com a primeira opção e, se permitido, "outro" com texto.
 */
export function buildAnswerForItem(item: ItemDefinition): ItemResponseValue {
  switch (item.type) {
    case ChecklistQuestionType.SingleChoice:
      return { selectedOption: item.options?.[0]?.id ?? '' };
    case ChecklistQuestionType.MultipleChoice:
      return item.allowOtherOption
        ? {
            selectedOptions: [item.options?.[0]?.id ?? '', OTHER_OPTION_VALUE],
            otherText: COMPLETE_OTHER_TEXT,
          }
        : { selectedOptions: [item.options?.[0]?.id ?? ''] };
    case ChecklistQuestionType.RestrictedText:
      return { customText: 'note' };
    default:
      return {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Curious,
      };
  }
}

/** Respostas de todas as perguntas da Completa, indexadas pelo ID legado. */
export function buildCompleteAnswers(
  schema: ChecklistSchema,
): Readonly<Record<string, ItemResponseValue>> {
  const answers: Record<string, ItemResponseValue> = {};
  for (const item of flattenSchemaItems(schema)) {
    answers[item.id] = buildAnswerForItem(item);
  }
  return answers;
}
