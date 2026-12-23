import { FlattenedChecklistRow } from '../../models';
import {
  estimateRowHeight,
  FIRST_DYNAMIC_SCALE_STYLE_INDEX,
  formatNonScaleTextValue,
  groupRowsByCategory,
  XLSX_STYLES,
  XlsxCellSpec,
  XlsxGroupedRows,
  XlsxLayoutBuildContext,
  XlsxLayoutProcessor,
  XlsxRowSpec,
  XlsxSheetConfig,
} from './xlsx-workbook.types';
import { rolePairToLegacyKey } from '../../models/enums';
import { resolveScaleLabel } from '../../models/checklist-options.helpers';
import { orderGroupedRowsForLanguage } from '../../utils/group-order.helpers';

function formatModernScaleCellValue(
  valueLabel: string,
  color: string | undefined,
  roleHint: string | undefined,
  scaleStyleByColor: ReadonlyMap<string, number>,
): { readonly text: string; readonly styleId: number } {
  const prefix = roleHint ? `${roleHint}: ` : '';
  if (color) {
    const styleId = scaleStyleByColor.get(color.toUpperCase()) ?? XLSX_STYLES.TEXT_VALUE;
    return {
      text: `${prefix}${valueLabel}`,
      styleId,
    };
  }
  return {
    text: `${prefix}${valueLabel}`,
    styleId: XLSX_STYLES.UNANSWERED_CENTER,
  };
}

function pushMergedRow(
  rows: XlsxRowSpec[],
  merges: string[],
  rowIndex: number,
  height: number,
  value: string,
  styleId: number,
): number {
  rows.push({
    rowIndex,
    height,
    cells: [
      { col: 1, value, styleId },
      { col: 2, value: '', styleId },
      { col: 3, value: '', styleId },
    ],
  });
  merges.push(`A${rowIndex}:C${rowIndex}`);
  return rowIndex + 1;
}

function appendModernHeaderRows(
  rows: XlsxRowSpec[],
  merges: string[],
  texts: XlsxLayoutBuildContext['input']['texts'],
  layoutLabel: string,
): number {
  let rowIndex = 1;
  // texts.owner = DisplayName/Nick (montado na página de export antes do worker).
  const ownerPart =
    texts.owner && texts.owner.trim().length > 0
      ? `${texts.ownerLabel ?? 'Checklist preenchido por'} ${texts.owner.trim()}  •  `
      : '';
  const editionPart = texts.editionLabel === undefined ? '' : `  •  ${texts.editionLabel}`;
  const metaText = `${ownerPart}${texts.generatedAtLabel}: ${texts.generatedAtValue}${editionPart}  •  ${layoutLabel}`;
  rowIndex = pushMergedRow(rows, merges, rowIndex, 22, metaText, XLSX_STYLES.META);
  return rowIndex + 1; // Espaçamento
}

function appendModernLegendRows(
  rows: XlsxRowSpec[],
  merges: string[],
  startRow: number,
  orderedScales: XlsxLayoutBuildContext['orderedScales'],
  texts: XlsxLayoutBuildContext['input']['texts'],
  legendTitle: string,
): number {
  let rowIndex = pushMergedRow(rows, merges, startRow, 24, legendTitle, XLSX_STYLES.LEGEND_HEADER);

  const legendEntries: { text: string; styleId: number }[] = orderedScales.map((scale, idx) => ({
    text: resolveScaleLabel(scale, texts.scales),
    styleId: FIRST_DYNAMIC_SCALE_STYLE_INDEX + idx,
  }));
  legendEntries.push({
    text: texts.notAnsweredLabel,
    styleId: XLSX_STYLES.UNANSWERED_CENTER,
  });

  for (let i = 0; i < legendEntries.length; i += 3) {
    const chunk = legendEntries.slice(i, i + 3);
    const cells: XlsxCellSpec[] = [];
    for (let col = 1; col <= 3; col += 1) {
      const entry = chunk[col - 1];
      cells.push({
        col,
        value: entry ? entry.text : '',
        styleId: entry ? entry.styleId : XLSX_STYLES.UNANSWERED_CENTER,
      });
    }
    rows.push({ rowIndex, height: 22, cells });
    rowIndex += 1;
  }

  return rowIndex;
}

function resolveModernRoleHeaders(
  group: XlsxGroupedRows,
  texts: XlsxLayoutBuildContext['input']['texts'],
  groupSchemaMap: ReadonlyMap<string, XlsxLayoutBuildContext['input']['schema']['groups'][number]>,
): { readonly primary: string; readonly secondary: string } {
  const schemaGroup = groupSchemaMap.get(group.groupId);
  const groupRoles = schemaGroup
    ? texts.roles[rolePairToLegacyKey(schemaGroup.rolePairId)]
    : undefined;
  const firstDualRow = group.rows.find((row) => row.isDualRole);
  return {
    primary: groupRoles?.primary ?? firstDualRow?.primaryRoleLabel ?? '',
    secondary: groupRoles?.secondary ?? firstDualRow?.secondaryRoleLabel ?? '',
  };
}

interface ModernGroupRenderParams {
  readonly rows: XlsxRowSpec[];
  readonly merges: string[];
  readonly startRow: number;
  readonly group: XlsxGroupedRows;
  readonly texts: XlsxLayoutBuildContext['input']['texts'];
  readonly labels: XlsxLayoutBuildContext['input']['labels'];
  readonly hasDualRoleColumns: boolean;
  readonly primaryColumnHeader: string;
  readonly secondaryColumnHeader: string;
  readonly notAnsweredLabel: string;
  readonly scaleStyleByColor: ReadonlyMap<string, number>;
}

function appendModernGroupHeader(params: ModernGroupRenderParams): number {
  const {
    rows,
    merges,
    startRow,
    group,
    texts,
    labels,
    hasDualRoleColumns,
    primaryColumnHeader,
    secondaryColumnHeader,
  } = params;
  const groupTitle = texts.groups[group.groupId]?.title ?? group.groupTitle;
  let rowIndex = pushMergedRow(rows, merges, startRow, 25, groupTitle, XLSX_STYLES.CATEGORY_TITLE);

  const groupDescription = texts.groups[group.groupId]?.description;
  if (groupDescription && groupDescription.trim().length > 0) {
    rowIndex = pushMergedRow(
      rows,
      merges,
      rowIndex,
      estimateRowHeight(groupDescription, 90),
      groupDescription,
      XLSX_STYLES.SUBTITLE_ITALIC,
    );
  }

  if (hasDualRoleColumns) {
    rows.push({
      rowIndex,
      height: 22,
      cells: [
        { col: 1, value: labels.itemHeader, styleId: XLSX_STYLES.COL_HEADER_LEFT },
        { col: 2, value: primaryColumnHeader, styleId: XLSX_STYLES.COL_HEADER_CENTER },
        { col: 3, value: secondaryColumnHeader, styleId: XLSX_STYLES.COL_HEADER_CENTER },
      ],
    });
  } else {
    rows.push({
      rowIndex,
      height: 22,
      cells: [
        { col: 1, value: labels.itemHeader, styleId: XLSX_STYLES.COL_HEADER_LEFT },
        { col: 2, value: labels.valueHeader, styleId: XLSX_STYLES.COL_HEADER_LEFT },
        { col: 3, value: '', styleId: XLSX_STYLES.COL_HEADER_LEFT },
      ],
    });
    merges.push(`B${rowIndex}:C${rowIndex}`);
  }

  return rowIndex + 1;
}

function appendModernDualRoleItemRow(
  rows: XlsxRowSpec[],
  rowIndex: number,
  row: FlattenedChecklistRow,
  notAnsweredLabel: string,
  scaleStyleByColor: ReadonlyMap<string, number>,
  primaryColumnHeader: string,
  secondaryColumnHeader: string,
): void {
  const showRoleHint =
    row.primaryRoleLabel !== primaryColumnHeader ||
    (row.secondaryRoleLabel ?? '') !== secondaryColumnHeader;

  const primaryFormatted = formatModernScaleCellValue(
    row.primaryValueLabel,
    row.primaryColor,
    showRoleHint ? row.primaryRoleLabel : undefined,
    scaleStyleByColor,
  );
  const secondaryFormatted = formatModernScaleCellValue(
    row.secondaryValueLabel ?? notAnsweredLabel,
    row.secondaryColor,
    showRoleHint ? row.secondaryRoleLabel : undefined,
    scaleStyleByColor,
  );

  rows.push({
    rowIndex,
    height: Math.max(
      estimateRowHeight(row.itemLabel, 40),
      estimateRowHeight(primaryFormatted.text, 24),
      estimateRowHeight(secondaryFormatted.text, 24),
    ),
    cells: [
      { col: 1, value: row.itemLabel, styleId: XLSX_STYLES.ITEM_LABEL },
      { col: 2, value: primaryFormatted.text, styleId: primaryFormatted.styleId },
      { col: 3, value: secondaryFormatted.text, styleId: secondaryFormatted.styleId },
    ],
  });
}

function appendModernSingleScaleItemRow(
  rows: XlsxRowSpec[],
  merges: string[],
  rowIndex: number,
  row: FlattenedChecklistRow,
  scaleStyleByColor: ReadonlyMap<string, number>,
): void {
  const singleFormatted = formatModernScaleCellValue(
    row.primaryValueLabel,
    row.primaryColor,
    undefined,
    scaleStyleByColor,
  );
  rows.push({
    rowIndex,
    height: Math.max(
      estimateRowHeight(row.itemLabel, 40),
      estimateRowHeight(singleFormatted.text, 48),
    ),
    cells: [
      { col: 1, value: row.itemLabel, styleId: XLSX_STYLES.ITEM_LABEL },
      { col: 2, value: singleFormatted.text, styleId: singleFormatted.styleId },
      { col: 3, value: '', styleId: singleFormatted.styleId },
    ],
  });
  merges.push(`B${rowIndex}:C${rowIndex}`);
}

function appendModernTextItemRow(
  rows: XlsxRowSpec[],
  merges: string[],
  rowIndex: number,
  row: FlattenedChecklistRow,
  notAnsweredLabel: string,
): void {
  const formattedText = formatNonScaleTextValue(row, notAnsweredLabel);
  const isUnanswered = formattedText === notAnsweredLabel && row.customNote.trim().length === 0;
  const cellStyle = isUnanswered ? XLSX_STYLES.UNANSWERED_LEFT : XLSX_STYLES.TEXT_VALUE;

  rows.push({
    rowIndex,
    height: Math.max(estimateRowHeight(row.itemLabel, 40), estimateRowHeight(formattedText, 50)),
    cells: [
      { col: 1, value: row.itemLabel, styleId: XLSX_STYLES.ITEM_LABEL },
      { col: 2, value: formattedText, styleId: cellStyle },
      { col: 3, value: '', styleId: cellStyle },
    ],
  });
  merges.push(`B${rowIndex}:C${rowIndex}`);
}

function appendModernGroupItems(params: ModernGroupRenderParams): number {
  const {
    rows,
    merges,
    startRow,
    group,
    notAnsweredLabel,
    scaleStyleByColor,
    primaryColumnHeader,
    secondaryColumnHeader,
  } = params;
  let rowIndex = startRow;
  for (const row of group.rows) {
    if (row.isDualRole) {
      appendModernDualRoleItemRow(
        rows,
        rowIndex,
        row,
        notAnsweredLabel,
        scaleStyleByColor,
        primaryColumnHeader,
        secondaryColumnHeader,
      );
    } else if (row.primaryColor) {
      appendModernSingleScaleItemRow(rows, merges, rowIndex, row, scaleStyleByColor);
    } else {
      appendModernTextItemRow(rows, merges, rowIndex, row, notAnsweredLabel);
    }
    rowIndex += 1;
  }
  return rowIndex;
}

/**
 * Processador dedicado ao layout **Moderno** no Excel:
 * visual claro com cabeçalhos em negrito preto (sem fundos escuros) e células de escala em tons pastéis.
 */
export const modernXlsxLayoutProcessor: XlsxLayoutProcessor = {
  layout: 'modern',
  buildSheet(context: XlsxLayoutBuildContext): XlsxSheetConfig {
    const { input, orderedScales, scaleStyleByColor } = context;
    const groupSchemaMap = new Map(input.schema.groups.map((group) => [group.id, group]));
    const groupedRows = orderGroupedRowsForLanguage(
      groupRowsByCategory(input.rows),
      input.schema,
      input.texts.groupOrders,
    );

    const rows: XlsxRowSpec[] = [];
    const merges: string[] = [];

    let rowIndex = appendModernHeaderRows(rows, merges, input.texts, input.labels.layoutLabel);
    rowIndex = appendModernLegendRows(
      rows,
      merges,
      rowIndex,
      orderedScales,
      input.texts,
      input.labels.legendTitle,
    );

    for (const group of groupedRows) {
      rowIndex += 1;
      const hasDualRoleColumns = group.rows.some((row) => row.isDualRole);
      const { primary: primaryColumnHeader, secondary: secondaryColumnHeader } =
        resolveModernRoleHeaders(group, input.texts, groupSchemaMap);

      const groupParams: ModernGroupRenderParams = {
        rows,
        merges,
        startRow: rowIndex,
        group,
        texts: input.texts,
        labels: input.labels,
        hasDualRoleColumns,
        primaryColumnHeader,
        secondaryColumnHeader,
        notAnsweredLabel: input.texts.notAnsweredLabel,
        scaleStyleByColor,
      };

      rowIndex = appendModernGroupHeader(groupParams);
      rowIndex = appendModernGroupItems({ ...groupParams, startRow: rowIndex });
    }

    return {
      colWidths: [46, 28, 28],
      freezeTopRows: 1,
      landscape: false,
      rows,
      merges,
    };
  },
};
