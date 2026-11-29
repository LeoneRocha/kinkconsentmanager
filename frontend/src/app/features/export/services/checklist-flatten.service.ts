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
  ResolvedPreviewTexts,
  resolveOrderedChoiceOptions,
  resolveScaleLabel,
  ScaleId,
  ScaleOption,
} from '../../../core/models';

function hasOwn(obj: object, key: string): boolean {
  return Object.hasOwn(obj, key);
}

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

function resolveScaleValueLabel(
  scaleId: string | undefined,
  scaleMap: ReadonlyMap<ScaleId, ScaleOption>,
  texts: ResolvedPreviewTexts,
): { readonly label: string; readonly scale: ScaleOption | undefined } {
  if (!scaleId) {
    return { label: texts.notAnsweredLabel, scale: undefined };
  }
  const scale = scaleMap.get(scaleId);
  if (scale) {
    return { label: resolveScaleLabel(scale, texts.scales), scale };
  }
  return { label: texts.scales[scaleId] ?? scaleId, scale: undefined };
}

/**
 * Pure transformation service that normalizes schema groups, items, answers, and resolved texts
 * into a flat sequence of rows for tabular exporters (PDF and CSV).
 */
@Injectable({ providedIn: 'root' })
export class ChecklistFlattenService {
  /**
   * Flattens checklist groups (sorted by `order`) and their items into resolved export rows.
   */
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

    const orderedGroups = [...schema.groups].sort((a, b) => a.order - b.order);
    const rows: FlattenedChecklistRow[] = [];

    for (const group of orderedGroups) {
      const groupTitle = texts.groups[group.id]?.title ?? group.id;
      const groupRoles = texts.roles[group.rolePairId] ?? { primary: group.rolePairId };

      for (const item of group.items) {
        registerScales(item.scales);
        const answer = hasOwn(answers, item.id) ? answers[item.id] : undefined;
        const itemLabel = texts.items[item.id]?.label ?? item.id;
        const itemRolePairId = item.rolePairId ?? group.rolePairId;
        const itemRoles = texts.roles[itemRolePairId] ?? groupRoles;
        const isDualRole = item.type === 'scale_matrix' && (item.dualRole ?? group.defaultDualRole);

        if (item.type === 'scale_matrix') {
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

  private buildSingleChoiceRow(
    groupId: string,
    groupTitle: string,
    item: ItemDefinition,
    itemLabel: string,
    primaryRoleLabel: string,
    answer: ItemResponseValue | undefined,
    texts: ResolvedPreviewTexts,
    resolveChoiceLabel: (optionKey: string) => string,
  ): FlattenedChecklistRow {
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

  private buildMultipleChoiceRow(
    groupId: string,
    groupTitle: string,
    item: ItemDefinition,
    itemLabel: string,
    primaryRoleLabel: string,
    answer: ItemResponseValue | undefined,
    texts: ResolvedPreviewTexts,
    resolveChoiceLabel: (optionKey: string) => string,
  ): FlattenedChecklistRow {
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

  private buildRestrictedTextRow(
    groupId: string,
    groupTitle: string,
    item: ItemDefinition,
    itemLabel: string,
    primaryRoleLabel: string,
    answer: ItemResponseValue | undefined,
    texts: ResolvedPreviewTexts,
  ): FlattenedChecklistRow {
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

  private buildNonScaleRow(
    groupId: string,
    groupTitle: string,
    item: ItemDefinition,
    itemLabel: string,
    primaryRoleLabel: string,
    answer: ItemResponseValue | undefined,
    texts: ResolvedPreviewTexts,
  ): FlattenedChecklistRow {
    const resolveChoiceLabel = this.createChoiceLabelResolver(item, texts);

    switch (item.type) {
      case 'single_choice':
        return this.buildSingleChoiceRow(
          groupId,
          groupTitle,
          item,
          itemLabel,
          primaryRoleLabel,
          answer,
          texts,
          resolveChoiceLabel,
        );
      case 'multiple_choice':
        return this.buildMultipleChoiceRow(
          groupId,
          groupTitle,
          item,
          itemLabel,
          primaryRoleLabel,
          answer,
          texts,
          resolveChoiceLabel,
        );
      case 'restricted_text':
        return this.buildRestrictedTextRow(
          groupId,
          groupTitle,
          item,
          itemLabel,
          primaryRoleLabel,
          answer,
          texts,
        );
      case 'scale_matrix':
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
