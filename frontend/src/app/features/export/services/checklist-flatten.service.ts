import { Injectable } from '@angular/core';
import {
  ChecklistSchema,
  ChoiceOptionDefinition,
  FlattenedChecklistRow,
  getScaleAnswerValue,
  ItemDefinition,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
  resolveChoiceOptionLabel,
  resolveOptOutLabel,
  ResolvedPreviewTexts,
  resolveOrderedChoiceOptions,
  resolveScaleLabel,
  ScaleId,
  ScaleOption,
} from '../../../core/models';
import { orderGroupsForTexts } from '../../../core/utils/question-order.helpers';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  rolePairToLegacyKey,
  scaleLevelToLegacyKey,
} from '../../../core/models/enums';

/** Verifica se a chave é propriedade própria do objeto, sem consultar o protótipo. */
function hasOwn(obj: object, key: string): boolean {
  return Object.hasOwn(obj, key);
}

/** Dados necessários para montar a linha de um item de matriz de escala. */
interface ScaleMatrixRowInput {
  readonly groupId: string;
  readonly groupTitle: string;
  readonly item: ItemDefinition;
  readonly itemLabel: string;
  readonly isDualRole: boolean;
  readonly primaryRoleLabel: string;
  readonly secondaryRoleLabel: string | undefined;
  readonly answer: ItemResponseValue | undefined;
  readonly scaleMap: ReadonlyMap<ScaleId, ScaleOption>;
  readonly texts: ResolvedPreviewTexts;
}

/** Dados necessários para montar a linha de um item que não é matriz de escala. */
interface NonScaleRowInput {
  readonly groupId: string;
  readonly groupTitle: string;
  readonly item: ItemDefinition;
  readonly itemLabel: string;
  readonly primaryRoleLabel: string;
  readonly answer: ItemResponseValue | undefined;
  readonly texts: ResolvedPreviewTexts;
  readonly resolveChoiceLabel: (optionKey: string) => string;
}

/** Resolve o rótulo e a escala de uma resposta; sem resposta, retorna o texto de "não respondido". */
function resolveScaleValueLabel(
  scaleId: ScaleId | undefined,
  scaleMap: ReadonlyMap<ScaleId, ScaleOption>,
  texts: ResolvedPreviewTexts,
): { readonly label: string; readonly scale: ScaleOption | undefined } {
  // `NotApplicable` vale 0: a ausência é checada por `undefined`, nunca por valor falsy.
  if (scaleId === undefined) {
    return { label: texts.notAnsweredLabel, scale: undefined };
  }
  const scale = scaleMap.get(scaleId);
  if (scale) {
    return { label: resolveScaleLabel(scale, texts.scales), scale };
  }
  const legacyKey = scaleLevelToLegacyKey(scaleId);
  return { label: texts.scales[legacyKey] ?? legacyKey, scale: undefined };
}

/**
 * Serviço puro que normaliza grupos, itens, respostas e textos resolvidos do schema
 * em uma sequência plana de linhas para os exportadores tabulares (PDF, CSV e XLSX).
 */
@Injectable({ providedIn: 'root' })
export class ChecklistFlattenService {
  /** Achata os grupos do checklist e seus itens em linhas de exportação já resolvidas. */
  flatten(
    schema: ChecklistSchema,
    answers: Readonly<Record<string, ItemResponseValue>>,
    texts: ResolvedPreviewTexts,
  ): readonly FlattenedChecklistRow[] {
    const scaleMap = new Map<ScaleId, ScaleOption>();
    const registerScales = (list: readonly ScaleOption[] | undefined): void => {
      if (!list) {
        return;
      }
      for (const scale of list) {
        scaleMap.set(scale.id, scale);
        scaleMap.set(getScaleAnswerValue(scale), scale);
      }
    };

    registerScales(schema.scales);
    if (schema.scaleSets) {
      for (const key of Object.keys(schema.scaleSets)) {
        registerScales(schema.scaleSets[key]);
      }
    }

    const orderedGroups = orderGroupsForTexts(schema, texts);
    const rows: FlattenedChecklistRow[] = [];

    for (const group of orderedGroups) {
      const groupTitle = texts.groups[group.id]?.title ?? group.id;
      const groupRolePairKey = rolePairToLegacyKey(group.rolePairId);
      const groupRoles = texts.roles[groupRolePairKey] ?? { primary: groupRolePairKey };

      for (const item of group.items) {
        registerScales(item.scales);
        const answer = hasOwn(answers, item.id) ? answers[item.id] : undefined;
        const itemLabel = texts.items[item.id]?.label ?? item.id;
        const itemRolePairId = item.rolePairId ?? group.rolePairId;
        const itemRoles = texts.roles[rolePairToLegacyKey(itemRolePairId)] ?? groupRoles;
        const isDualRole =
          item.type === ChecklistQuestionType.ScaleMatrix &&
          (item.dualRole ?? group.defaultDualRole);

        if (item.type === ChecklistQuestionType.ScaleMatrix) {
          rows.push(
            this.buildScaleMatrixRow({
              groupId: group.id,
              groupTitle,
              item,
              itemLabel,
              isDualRole,
              primaryRoleLabel: itemRoles.primary,
              secondaryRoleLabel: itemRoles.secondary,
              answer,
              scaleMap,
              texts,
            }),
          );
          continue;
        }

        rows.push(
          this.buildNonScaleRow(
            group.id,
            groupTitle,
            item,
            itemLabel,
            itemRoles.primary,
            answer,
            texts,
          ),
        );
      }
    }

    return rows;
  }

  /** Monta a linha de matriz de escala, com valores e cores do papel primário e, se houver, do secundário. */
  private buildScaleMatrixRow(input: ScaleMatrixRowInput): FlattenedChecklistRow {
    const {
      groupId,
      groupTitle,
      item,
      itemLabel,
      isDualRole,
      primaryRoleLabel,
      secondaryRoleLabel,
      answer,
      scaleMap,
      texts,
    } = input;

    const primary = resolveScaleValueLabel(answer?.primaryScale, scaleMap, texts);

    if (!isDualRole) {
      return {
        groupId,
        groupTitle,
        itemId: item.id,
        itemLabel,
        isDualRole: false,
        primaryRoleLabel,
        primaryValueLabel: primary.label,
        ...(primary.scale ? { primaryColor: primary.scale.color } : {}),
        selectedOptionsLabels: [],
        customNote: '',
      };
    }

    const secondary = resolveScaleValueLabel(answer?.secondaryScale, scaleMap, texts);

    return {
      groupId,
      groupTitle,
      itemId: item.id,
      itemLabel,
      isDualRole: true,
      primaryRoleLabel,
      secondaryRoleLabel,
      primaryValueLabel: primary.label,
      secondaryValueLabel: secondary.label,
      ...(primary.scale ? { primaryColor: primary.scale.color } : {}),
      ...(secondary.scale ? { secondaryColor: secondary.scale.color } : {}),
      selectedOptionsLabels: [],
      customNote: '',
    };
  }

  /** Monta a linha de uma recusa: o rótulo dela é o valor; não há texto nem "outro". */
  private buildOptOutRow(
    input: NonScaleRowInput,
    optOut: ChecklistOptOutType,
  ): FlattenedChecklistRow {
    const label = resolveOptOutLabel(optOut, input.texts.optOutLabels);
    return {
      groupId: input.groupId,
      groupTitle: input.groupTitle,
      itemId: input.item.id,
      itemLabel: input.itemLabel,
      isDualRole: false,
      primaryRoleLabel: input.primaryRoleLabel,
      primaryValueLabel: label,
      selectedOptionsLabels: [label],
      customNote: '',
    };
  }

  /** Monta uma linha sem resposta, com o texto de "não respondido". */
  private buildUnansweredRow(
    groupId: string,
    groupTitle: string,
    itemId: string,
    itemLabel: string,
    primaryRoleLabel: string,
    notAnsweredLabel: string,
  ): FlattenedChecklistRow {
    return {
      groupId,
      groupTitle,
      itemId,
      itemLabel,
      isDualRole: false,
      primaryRoleLabel,
      primaryValueLabel: notAnsweredLabel,
      selectedOptionsLabels: [],
      customNote: '',
    };
  }

  /** Cria a função que resolve o rótulo traduzido de uma opção, por `id` ou valor. */
  private createChoiceLabelResolver(
    item: ItemDefinition,
    texts: ResolvedPreviewTexts,
  ): (optionKey: string) => string {
    const optionMap = new Map<string, ChoiceOptionDefinition>();
    for (const opt of resolveOrderedChoiceOptions(item.options)) {
      optionMap.set(opt.id, opt);
      optionMap.set(opt.value, opt);
    }
    return (optionKey: string): string => {
      const matched = optionMap.get(optionKey);
      if (matched) {
        return resolveChoiceOptionLabel(matched, texts.options);
      }
      return texts.options[optionKey] ?? optionKey;
    };
  }

  /** Monta a linha de escolha única, incluindo o texto livre da opção "outro". */
  private buildSingleChoiceRow(input: NonScaleRowInput): FlattenedChecklistRow {
    const {
      groupId,
      groupTitle,
      item,
      itemLabel,
      primaryRoleLabel,
      answer,
      texts,
      resolveChoiceLabel,
    } = input;
    const selected = answer?.selectedOption;
    if (!selected) {
      return this.buildUnansweredRow(
        groupId,
        groupTitle,
        item.id,
        itemLabel,
        primaryRoleLabel,
        texts.notAnsweredLabel,
      );
    }

    const isOther = selected === OTHER_OPTION_VALUE;
    const optionLabel = isOther ? texts.otherLabel : resolveChoiceLabel(selected);
    const trimmedOther = isOther ? (answer?.otherText ?? '').trim() : '';
    const primaryValueLabel =
      isOther && trimmedOther.length > 0 ? `${texts.otherLabel}: ${trimmedOther}` : optionLabel;

    return {
      groupId,
      groupTitle,
      itemId: item.id,
      itemLabel,
      isDualRole: false,
      primaryRoleLabel,
      primaryValueLabel,
      selectedOptionsLabels: [optionLabel],
      customNote: trimmedOther,
    };
  }

  /** Monta a linha de escolha múltipla, incluindo o texto livre da opção "outro". */
  private buildMultipleChoiceRow(input: NonScaleRowInput): FlattenedChecklistRow {
    const {
      groupId,
      groupTitle,
      item,
      itemLabel,
      primaryRoleLabel,
      answer,
      texts,
      resolveChoiceLabel,
    } = input;
    const selected = answer?.selectedOptions ?? [];
    if (selected.length === 0) {
      return this.buildUnansweredRow(
        groupId,
        groupTitle,
        item.id,
        itemLabel,
        primaryRoleLabel,
        texts.notAnsweredLabel,
      );
    }

    const hasOther = selected.includes(OTHER_OPTION_VALUE);
    const trimmedOther = hasOther ? (answer?.otherText ?? '').trim() : '';
    const selectedOptionsLabels = selected.map((optionId) =>
      optionId === OTHER_OPTION_VALUE ? texts.otherLabel : resolveChoiceLabel(optionId),
    );
    const formattedLabels = selected.map((optionId) => {
      if (optionId !== OTHER_OPTION_VALUE) {
        return resolveChoiceLabel(optionId);
      }
      return trimmedOther.length > 0 ? `${texts.otherLabel}: ${trimmedOther}` : texts.otherLabel;
    });

    return {
      groupId,
      groupTitle,
      itemId: item.id,
      itemLabel,
      isDualRole: false,
      primaryRoleLabel,
      primaryValueLabel: formattedLabels.join(', '),
      selectedOptionsLabels,
      customNote: trimmedOther,
    };
  }

  /** Monta a linha de texto restrito, usando o texto digitado como valor e nota. */
  private buildRestrictedTextRow(input: NonScaleRowInput): FlattenedChecklistRow {
    const { groupId, groupTitle, item, itemLabel, primaryRoleLabel, answer, texts } = input;
    const rawText = answer?.customText ?? '';
    const isAnswered = rawText.trim().length > 0;
    return {
      groupId,
      groupTitle,
      itemId: item.id,
      itemLabel,
      isDualRole: false,
      primaryRoleLabel,
      primaryValueLabel: isAnswered ? rawText : texts.notAnsweredLabel,
      selectedOptionsLabels: [],
      customNote: isAnswered ? rawText : '',
    };
  }

  /** Despacha a montagem da linha conforme o tipo do item que não é matriz de escala. */
  private buildNonScaleRow(
    groupId: string,
    groupTitle: string,
    item: ItemDefinition,
    itemLabel: string,
    primaryRoleLabel: string,
    answer: ItemResponseValue | undefined,
    texts: ResolvedPreviewTexts,
  ): FlattenedChecklistRow {
    const input: NonScaleRowInput = {
      groupId,
      groupTitle,
      item,
      itemLabel,
      primaryRoleLabel,
      answer,
      texts,
      resolveChoiceLabel: this.createChoiceLabelResolver(item, texts),
    };

    // 0 é recusa válida; em escala ela não existe.
    if (answer?.optOut !== undefined && item.type !== ChecklistQuestionType.ScaleMatrix) {
      return this.buildOptOutRow(input, answer.optOut);
    }

    switch (item.type) {
      case ChecklistQuestionType.SingleChoice:
        return this.buildSingleChoiceRow(input);
      case ChecklistQuestionType.MultipleChoice:
        return this.buildMultipleChoiceRow(input);
      case ChecklistQuestionType.RestrictedText:
        return this.buildRestrictedTextRow(input);
      case ChecklistQuestionType.ScaleMatrix:
        return this.buildUnansweredRow(
          groupId,
          groupTitle,
          item.id,
          itemLabel,
          primaryRoleLabel,
          texts.notAnsweredLabel,
        );
    }
  }
}
