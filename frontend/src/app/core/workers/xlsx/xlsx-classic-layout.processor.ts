import { FlattenedChecklistRow, ItemDefinition } from '../../models';
import {
  BLACK_ARGB,
  columnLetter,
  estimateRowHeight,
  formatNonScaleTextValue,
  groupRowsByCategory,
  toArgb,
  UNANSWERED_GRAY_ARGB,
  XLSX_STYLES,
  XlsxCellSpec,
  XlsxGroupedRows,
  XlsxLayoutBuildContext,
  XlsxLayoutProcessor,
  XlsxRichTextRun,
  XlsxRowSpec,
  XlsxSheetConfig,
} from './xlsx-workbook.types';
import { ChecklistQuestionType, rolePairToLegacyKey } from '../../models/enums';
import { resolveScaleLabel } from '../../models/checklist-options.helpers';
import { orderGroupedRowsForLanguage } from '../../utils/group-order.helpers';

function formatClassicDotCell(
  color: string | undefined,
  scaleDotStyleByColor: ReadonlyMap<string, number>,
): { readonly text: string; readonly styleId: number } {
  if (color) {
    const styleId = scaleDotStyleByColor.get(color.toUpperCase()) ?? XLSX_STYLES.CLASSIC_EMPTY_DOT;
    return { text: '●', styleId };
  }
  return { text: '○', styleId: XLSX_STYLES.CLASSIC_EMPTY_DOT };
}

interface ClassicGridWriter {
  readonly setCell: (rowIdx: number, col: number, spec: XlsxCellSpec) => void;
  readonly setRowHeight: (rowIdx: number, h: number) => void;
  readonly mergeAndFill: (
    rowIdx: number,
    startCol: number,
    endCol: number,
    spec: Omit<XlsxCellSpec, 'col'>,
  ) => void;
}

function resolveClassicTrackSubtitle(
  group: XlsxGroupedRows,
  texts: XlsxLayoutBuildContext['input']['texts'],
  groupSchemaMap: ReadonlyMap<string, XlsxLayoutBuildContext['input']['schema']['groups'][number]>,
  isScaleRow: (row: FlattenedChecklistRow) => boolean,
): string | null {
  const hasScaleRows = group.rows.some(isScaleRow);
  const hasDualRoleColumns = group.rows.some((row) => row.isDualRole);
  if (!hasDualRoleColumns && !hasScaleRows) {
    return null;
  }

  const schemaGroup = groupSchemaMap.get(group.groupId);
  const groupRoles = schemaGroup
    ? texts.roles[rolePairToLegacyKey(schemaGroup.rolePairId)]
    : undefined;
  const firstDualRow = group.rows.find((row) => row.isDualRole);
  const primaryRole = groupRoles?.primary ?? firstDualRow?.primaryRoleLabel ?? '';
  const secondaryRole = groupRoles?.secondary ?? firstDualRow?.secondaryRoleLabel ?? '';
  const subtitle = hasDualRoleColumns ? `${primaryRole}, ${secondaryRole}` : primaryRole;
  return subtitle.trim().length > 0 ? subtitle : null;
}

function appendClassicScaleRow(
  writer: ClassicGridWriter,
  rowIdx: number,
  c0: number,
  row: FlattenedChecklistRow,
  scaleStyleByColor: ReadonlyMap<string, number>,
): number {
  const primaryDot = formatClassicDotCell(row.primaryColor, scaleStyleByColor);
  writer.setCell(rowIdx, c0, { col: c0, value: primaryDot.text, styleId: primaryDot.styleId });

  if (row.isDualRole) {
    const secondaryDot = formatClassicDotCell(row.secondaryColor, scaleStyleByColor);
    writer.setCell(rowIdx, c0 + 1, {
      col: c0 + 1,
      value: secondaryDot.text,
      styleId: secondaryDot.styleId,
    });
  } else {
    writer.setCell(rowIdx, c0 + 1, { col: c0 + 1, value: '', styleId: XLSX_STYLES.DEFAULT });
  }

  writer.setCell(rowIdx, c0 + 2, {
    col: c0 + 2,
    value: row.itemLabel,
    styleId: XLSX_STYLES.CLASSIC_ITEM_LABEL,
  });
  writer.setRowHeight(rowIdx, estimateRowHeight(row.itemLabel, 33));
  return rowIdx + 1;
}

function appendClassicTextRow(
  writer: ClassicGridWriter,
  rowIdx: number,
  c0: number,
  row: FlattenedChecklistRow,
  notAnsweredLabel: string,
): number {
  const formattedText = formatNonScaleTextValue(row, notAnsweredLabel);
  writer.mergeAndFill(rowIdx, c0, c0 + 2, {
    value: `${row.itemLabel}:`,
    styleId: XLSX_STYLES.CLASSIC_TEXT_LABEL,
  });
  writer.setRowHeight(rowIdx, estimateRowHeight(`${row.itemLabel}:`, 40));
  let nextRow = rowIdx + 1;

  writer.mergeAndFill(nextRow, c0, c0 + 2, {
    value: formattedText,
    styleId: XLSX_STYLES.CLASSIC_TEXT_VALUE,
  });
  writer.setRowHeight(nextRow, estimateRowHeight(formattedText, 40));
  return nextRow + 1;
}

function appendClassicGroupToTrack(
  writer: ClassicGridWriter,
  startRow: number,
  c0: number,
  group: XlsxGroupedRows,
  context: {
    readonly texts: XlsxLayoutBuildContext['input']['texts'];
    readonly groupSchemaMap: ReadonlyMap<
      string,
      XlsxLayoutBuildContext['input']['schema']['groups'][number]
    >;
    readonly scaleStyleByColor: ReadonlyMap<string, number>;
    readonly isScaleRow: (row: FlattenedChecklistRow) => boolean;
  },
): number {
  const groupTitle = context.texts.groups[group.groupId]?.title ?? group.groupTitle;
  writer.mergeAndFill(startRow, c0, c0 + 2, {
    value: groupTitle,
    styleId: XLSX_STYLES.CLASSIC_CATEGORY_TITLE,
  });
  writer.setRowHeight(startRow, 23);
  let r = startRow + 1;

  const subtitle = resolveClassicTrackSubtitle(
    group,
    context.texts,
    context.groupSchemaMap,
    context.isScaleRow,
  );
  if (subtitle) {
    writer.mergeAndFill(r, c0, c0 + 2, {
      value: subtitle,
      styleId: XLSX_STYLES.SUBTITLE_ITALIC,
    });
    writer.setRowHeight(r, 18);
    r += 1;
  }

  for (const row of group.rows) {
    r = context.isScaleRow(row)
      ? appendClassicScaleRow(writer, r, c0, row, context.scaleStyleByColor)
      : appendClassicTextRow(writer, r, c0, row, context.texts.notAnsweredLabel);
  }

  return r + 1;
}

/**
 * Processador dedicado ao layout **Clássico** minimalista no Excel:
 * zero preenchimentos de fundo, fontes pretas com cabeçalhos maiores em negrito,
 * bolinhas coloridas ●/○ à esquerda de cada prática e 3 colunas balanceadas espelhando a tela.
 */
export const classicXlsxLayoutProcessor: XlsxLayoutProcessor = {
  layout: 'classic',
  buildSheet(context: XlsxLayoutBuildContext): XlsxSheetConfig {
    const { input, orderedScales, scaleStyleByColor } = context;
    const groupSchemaMap = new Map(input.schema.groups.map((group) => [group.id, group]));
    const itemSchemaMap = new Map<string, ItemDefinition>();
    for (const group of input.schema.groups) {
      for (const item of group.items) {
        itemSchemaMap.set(item.id, item);
      }
    }

    const groupedRows = orderGroupedRowsForLanguage(
      groupRowsByCategory(input.rows),
      input.schema,
      input.texts.groupOrders,
    );
    const grid = new Map<number, Map<number, XlsxCellSpec>>();
    const rowHeights = new Map<number, number>();
    const merges: string[] = [];

    const setCell = (rowIdx: number, col: number, spec: XlsxCellSpec): void => {
      let cols = grid.get(rowIdx);
      if (!cols) {
        cols = new Map<number, XlsxCellSpec>();
        grid.set(rowIdx, cols);
      }
      cols.set(col, spec);
    };

    const setRowHeight = (rowIdx: number, h: number): void => {
      const prev = rowHeights.get(rowIdx) ?? 18;
      if (h > prev) {
        rowHeights.set(rowIdx, h);
      }
    };

    const mergeAndFill = (
      rowIdx: number,
      startCol: number,
      endCol: number,
      spec: Omit<XlsxCellSpec, 'col'>,
    ): void => {
      for (let col = startCol; col <= endCol; col += 1) {
        setCell(rowIdx, col, {
          col,
          value: col === startCol ? spec.value : '',
          styleId: spec.styleId,
          ...(col === startCol && spec.runs ? { runs: spec.runs } : {}),
        });
      }
      if (endCol > startCol) {
        merges.push(`${columnLetter(startCol)}${rowIdx}:${columnLetter(endCol)}${rowIdx}`);
      }
    };

    // texts.owner = DisplayName/Nick (montado na página de export antes do worker).
    const ownerLine =
      input.texts.owner && input.texts.owner.trim().length > 0
        ? `${input.texts.ownerLabel ?? 'Checklist preenchido por'} ${input.texts.owner.trim()}`
        : null;
    const editionPart =
      input.texts.editionLabel === undefined ? '' : `  •  ${input.texts.editionLabel}`;
    const generatedLine = `${input.texts.generatedAtLabel}: ${input.texts.generatedAtValue}${editionPart}`;
    mergeAndFill(1, 1, 11, {
      value: ownerLine ? `${ownerLine}  •  ${generatedLine}` : generatedLine,
      styleId: XLSX_STYLES.META_PLAIN,
    });
    setRowHeight(1, 18);

    const legendRuns: XlsxRichTextRun[] = [
      { text: '○ ', colorArgb: UNANSWERED_GRAY_ARGB, size: 11 },
      { text: `${input.texts.notAnsweredLabel}`, colorArgb: BLACK_ARGB, size: 9.5 },
    ];
    for (const scale of orderedScales) {
      const label = resolveScaleLabel(scale, input.texts.scales);
      legendRuns.push(
        { text: '    ● ', bold: true, colorArgb: toArgb(scale.color, BLACK_ARGB), size: 11 },
        { text: label, colorArgb: BLACK_ARGB, size: 9.5 },
      );
    }
    mergeAndFill(2, 1, 11, {
      value: legendRuns.map((r) => r.text).join(''),
      styleId: XLSX_STYLES.LEGEND_DIVIDER,
      runs: legendRuns,
    });
    setRowHeight(2, 24);

    const isScaleRow = (row: FlattenedChecklistRow): boolean => {
      const schemaItem = itemSchemaMap.get(row.itemId);
      return (
        schemaItem?.type === ChecklistQuestionType.ScaleMatrix ||
        row.isDualRole ||
        Boolean(row.primaryColor)
      );
    };

    const estimateGroupLines = (group: XlsxGroupedRows): number => {
      let lines = 3;
      for (const row of group.rows) {
        lines += isScaleRow(row) ? 1 : 2;
      }
      return lines;
    };

    const trackGroups: XlsxGroupedRows[][] = [[], [], []];
    const groupHeights = groupedRows.map(estimateGroupLines);
    const totalLines = groupHeights.reduce((sum, val) => sum + val, 0);
    const targetLinesPerTrack = Math.max(1, Math.ceil(totalLines / 3));

    let trackIdx = 0;
    let currentTrackLines = 0;
    groupedRows.forEach((group, idx) => {
      const remainingGroups = groupedRows.length - idx;
      const remainingTracks = 2 - trackIdx;
      if (
        trackIdx < 2 &&
        currentTrackLines > 0 &&
        currentTrackLines + groupHeights[idx] * 0.5 > targetLinesPerTrack &&
        remainingGroups >= remainingTracks
      ) {
        trackIdx += 1;
        currentTrackLines = 0;
      }
      trackGroups[trackIdx].push(group);
      currentTrackLines += groupHeights[idx];
    });

    const baseColumns = [1, 5, 9] as const;
    const writer: ClassicGridWriter = { setCell, setRowHeight, mergeAndFill };
    const groupContext = {
      texts: input.texts,
      groupSchemaMap,
      scaleStyleByColor,
      isScaleRow,
    };

    trackGroups.forEach((groupsInTrack, tIdx) => {
      const c0 = baseColumns[tIdx];
      let r = 4;
      for (const group of groupsInTrack) {
        r = appendClassicGroupToTrack(writer, r, c0, group, groupContext);
      }
    });

    const sortedRowIndices = Array.from(grid.keys()).sort((a, b) => a - b);
    const rows: XlsxRowSpec[] = sortedRowIndices.map((rowIdx) => {
      const colsMap = grid.get(rowIdx)!;
      const sortedCols = Array.from(colsMap.keys()).sort((a, b) => a - b);
      return {
        rowIndex: rowIdx,
        height: rowHeights.get(rowIdx) ?? 20,
        cells: sortedCols.map((col) => colsMap.get(col)!),
      };
    });

    return {
      colWidths: [3.4, 3.4, 36, 3, 3.4, 3.4, 36, 3, 3.4, 3.4, 36],
      freezeTopRows: 2,
      landscape: true,
      rows,
      merges,
    };
  },
};
