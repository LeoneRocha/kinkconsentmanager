import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ChecklistSchema,
  ChoiceOptionDefinition,
  getScaleAnswerValue,
  ItemDefinition,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
  resolveChoiceOptionLabel,
  resolveOptOutLabel,
  ResolvedPreviewTexts,
  resolveOrderedChoiceOptions,
  resolveOrderedScales,
  resolveScaleLabel,
  ScaleId,
  ScaleOption,
} from '../../../core/models';
import type { ExportPreviewLayout } from '../../../core/repositories/user-preferences.repository';
import { orderGroupsForTexts } from '../../../core/utils/question-order.helpers';
import { resolveUnansweredLegendLabel } from '../../../core/utils/results-view.helper';
import { LegendBarComponent } from '../legend-bar';
import {
  ChecklistQuestionType,
  rolePairToLegacyKey,
  scaleLevelToLegacyKey,
} from '../../../core/models/enums';
import {
  balanceModernGroupsIntoColumns,
  ModernColumns,
  SCREEN_COLUMN_METRICS,
} from '../../../core/utils/modern-column-balance.helper';

/** Célula de escala da pré-visualização (rótulo e cores da escala respondida). */
interface PreviewScaleCell {
  readonly answered: boolean;
  readonly label: string;
  readonly color?: string;
  readonly contrastColor?: string;
  readonly icon?: string;
}

/** Linha da pré-visualização referente a uma pergunta. */
interface PreviewRowViewModel {
  readonly itemId: string;
  readonly itemLabel: string;
  readonly type: ChecklistQuestionType;
  readonly isDualRole: boolean;
  readonly showRoleHint: boolean;
  readonly primaryRoleLabel: string;
  readonly secondaryRoleLabel?: string;
  readonly primaryScaleCell?: PreviewScaleCell;
  readonly secondaryScaleCell?: PreviewScaleCell;
  readonly formattedTextValue?: string;
  readonly isAnswered: boolean;
  /** Textos das células de resposta, usados para estimar a altura da linha nas colunas. */
  readonly valueLabels: readonly string[];
}

export type { ExportPreviewLayout };

/** Grupo da pré-visualização, com cabeçalhos de colunas e linhas. */
interface PreviewGroupViewModel {
  readonly groupId: string;
  readonly title: string;
  readonly description?: string;
  readonly hasDualRoleColumns: boolean;
  readonly hasScaleRows: boolean;
  readonly primaryColumnHeader: string;
  readonly secondaryColumnHeader: string;
  readonly rows: readonly PreviewRowViewModel[];
}

/** Pré-visualização em grade de todo o checklist, nos layouts moderno e clássico, usada na exportação e no link compartilhado. */
@Component({
  selector: 'app-full-grid-preview',
  imports: [LegendBarComponent],
  templateUrl: './full-grid-preview.component.html',
  styleUrl: './full-grid-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FullGridPreviewComponent {
  /** Expõe o enum de tipo de pergunta ao template. */
  protected readonly ChecklistQuestionType = ChecklistQuestionType;

  /** Schema do checklist. */
  readonly schema = input.required<ChecklistSchema>();
  /** Respostas indexadas pelo identificador do item. */
  readonly answers = input.required<Readonly<Record<string, ItemResponseValue>>>();
  /** Textos resolvidos (já traduzidos) da pré-visualização. */
  readonly texts = input.required<ResolvedPreviewTexts>();
  /** Layout da pré-visualização. */
  readonly layout = input<ExportPreviewLayout>('modern');
  /** Ativa a variação do layout otimizada para impressão. */
  readonly printMode = input<boolean>(false);
  /** Rótulo da informação de expiração do link, quando houver. */
  readonly expiresAtLabel = input<string | null>(null);
  /** Valor formatado da expiração do link, quando houver. */
  readonly expiresAtValue = input<string | null>(null);
  /** Escalas do schema na ordem de exibição. */
  protected readonly orderedScales = computed<readonly ScaleOption[]>(() =>
    resolveOrderedScales(this.schema().scales),
  );

  /** Item "Não respondido" da legenda moderna, quando as escalas não têm o nível 0. */
  protected readonly unansweredLegendLabel = computed<string | null>(() =>
    resolveUnansweredLegendLabel(this.orderedScales(), this.texts()),
  );

  /** Grupos e linhas prontos para renderização, com respostas e textos resolvidos. */
  protected readonly previewGroups = computed<readonly PreviewGroupViewModel[]>(() => {
    const schema = this.schema();
    const answers = this.answers();
    const texts = this.texts();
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

    registerScales(this.orderedScales());
    if (schema.scaleSets) {
      for (const key of Object.keys(schema.scaleSets)) {
        registerScales(schema.scaleSets[key]);
      }
    }

    const orderedGroups = orderGroupsForTexts(schema, texts);

    return orderedGroups.map((group) => {
      const groupTexts = texts.groups[group.id];
      const groupRoles = texts.roles[rolePairToLegacyKey(group.rolePairId)] ?? { primary: '' };

      const rows: PreviewRowViewModel[] = group.items.map((item) => {
        registerScales(item.scales);
        const answer = answers[item.id];
        const itemLabel = texts.items[item.id]?.label ?? item.id;
        const isDualRole =
          item.type === ChecklistQuestionType.ScaleMatrix &&
          (item.dualRole ?? group.defaultDualRole);
        const itemRolePairId = item.rolePairId ?? group.rolePairId;
        const itemRoles = texts.roles[rolePairToLegacyKey(itemRolePairId)] ?? groupRoles;
        const showRoleHint = isDualRole && itemRolePairId !== group.rolePairId;

        if (item.type === ChecklistQuestionType.ScaleMatrix) {
          const primaryScaleCell = this.buildScaleCell(answer?.primaryScale, scaleMap, texts);
          const secondaryScaleCell = isDualRole
            ? this.buildScaleCell(answer?.secondaryScale, scaleMap, texts)
            : undefined;
          const isAnswered = primaryScaleCell.answered || (secondaryScaleCell?.answered ?? false);

          return {
            itemId: item.id,
            itemLabel,
            type: item.type,
            isDualRole,
            showRoleHint,
            primaryRoleLabel: itemRoles.primary,
            secondaryRoleLabel: itemRoles.secondary,
            primaryScaleCell,
            secondaryScaleCell,
            isAnswered,
            valueLabels: secondaryScaleCell
              ? [primaryScaleCell.label, secondaryScaleCell.label]
              : [primaryScaleCell.label],
          };
        }

        const { formatted, answered } = this.formatNonScaleAnswer(item, answer, texts);
        return {
          itemId: item.id,
          itemLabel,
          type: item.type,
          isDualRole: false,
          showRoleHint: false,
          primaryRoleLabel: itemRoles.primary,
          formattedTextValue: formatted,
          isAnswered: answered,
          valueLabels: [formatted],
        };
      });

      const firstDualRow = rows.find((row) => row.isDualRole);
      const hasDualRoleColumns = firstDualRow !== undefined;
      const hasScaleRows = rows.some((row) => row.type === ChecklistQuestionType.ScaleMatrix);

      return {
        groupId: group.id,
        title: groupTexts?.title ?? group.id,
        description: groupTexts?.description,
        hasDualRoleColumns,
        hasScaleRows,
        primaryColumnHeader: groupRoles.primary || firstDualRow?.primaryRoleLabel || '',
        secondaryColumnHeader: groupRoles.secondary ?? firstDualRow?.secondaryRoleLabel ?? '',
        rows,
      };
    });
  });

  /** As duas colunas da Visualização Moderna. */
  protected readonly modernColumns = computed<
    ModernColumns<PreviewRowViewModel, PreviewGroupViewModel>
  >(() => balanceModernGroupsIntoColumns(this.previewGroups(), SCREEN_COLUMN_METRICS));

  /** Monta a célula de escala; sem resposta, usa o texto de "não respondido". */
  private buildScaleCell(
    scaleId: ScaleId | undefined,
    scaleMap: ReadonlyMap<ScaleId, ScaleOption>,
    texts: ResolvedPreviewTexts,
  ): PreviewScaleCell {
    // `NotApplicable` vale 0: a ausência é checada por `undefined`, nunca por valor falsy.
    if (scaleId === undefined) {
      return {
        answered: false,
        label: texts.notAnsweredLabel,
      };
    }

    const scale = scaleMap.get(scaleId);
    if (!scale) {
      return {
        answered: true,
        label: texts.scales[scaleLevelToLegacyKey(scaleId)] ?? scaleLevelToLegacyKey(scaleId),
      };
    }

    const label = resolveScaleLabel(scale, texts.scales);
    return {
      answered: true,
      label,
      color: scale.color,
      contrastColor: scale.contrastColor,
      icon: scale.icon,
    };
  }

  /** Formata a resposta de perguntas que não são matriz de escala e indica se foram respondidas. */
  private formatNonScaleAnswer(
    item: ItemDefinition,
    answer: ItemResponseValue | undefined,
    texts: ResolvedPreviewTexts,
  ): { readonly formatted: string; readonly answered: boolean } {
    const optionMap = new Map<string, ChoiceOptionDefinition>();
    for (const opt of resolveOrderedChoiceOptions(item.options)) {
      optionMap.set(opt.id, opt);
      optionMap.set(opt.value, opt);
    }

    // 0 é recusa válida; em escala ela não existe.
    if (answer?.optOut !== undefined && item.type !== ChecklistQuestionType.ScaleMatrix) {
      return { formatted: resolveOptOutLabel(answer.optOut, texts.optOutLabels), answered: true };
    }

    switch (item.type) {
      case ChecklistQuestionType.SingleChoice: {
        const selected = answer?.selectedOption;
        if (!selected) {
          return { formatted: texts.notAnsweredLabel, answered: false };
        }
        return {
          formatted: this.formatOptionValue(selected, answer?.otherText, texts, optionMap),
          answered: true,
        };
      }

      case ChecklistQuestionType.MultipleChoice: {
        const selected = answer?.selectedOptions ?? [];
        if (selected.length === 0) {
          return { formatted: texts.notAnsweredLabel, answered: false };
        }
        const labels = selected.map((optionId) =>
          this.formatOptionValue(optionId, answer?.otherText, texts, optionMap),
        );
        return {
          formatted: labels.join(', '),
          answered: true,
        };
      }

      case ChecklistQuestionType.RestrictedText:
      case ChecklistQuestionType.ScaleMatrix: {
        const rawText = answer?.customText ?? '';
        if (rawText.trim().length === 0) {
          return { formatted: texts.notAnsweredLabel, answered: false };
        }
        return {
          formatted: rawText,
          answered: true,
        };
      }
    }
  }

  /** Formata uma opção escolhida, incluindo o texto livre de "outro". */
  private formatOptionValue(
    optionId: string,
    otherText: string | undefined,
    texts: ResolvedPreviewTexts,
    optionMap: ReadonlyMap<string, ChoiceOptionDefinition>,
  ): string {
    if (optionId === OTHER_OPTION_VALUE) {
      const trimmed = (otherText ?? '').trim();
      return trimmed.length > 0 ? `${texts.otherLabel}: ${trimmed}` : texts.otherLabel;
    }
    const matched = optionMap.get(optionId);
    if (matched) {
      return resolveChoiceOptionLabel(matched, texts.options);
    }
    return texts.options[optionId] ?? optionId;
  }

  /** Texto localizado da escala para legenda e dicas, pela chave legada. */
  protected getScaleText(scale: ScaleOption): string {
    return resolveScaleLabel(scale, this.texts().scales);
  }
}
