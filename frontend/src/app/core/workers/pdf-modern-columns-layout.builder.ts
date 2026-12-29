import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { ChecklistSchema, FlattenedChecklistRow, ResolvedPreviewTexts } from '../models';
import { rolePairToLegacyKey } from '../models/enums';
import { resolveScaleLabel } from '../models/checklist-options.helpers';
import { orderGroupedRowsForLanguage } from '../utils/group-order.helpers';
import {
  balanceModernGroupsIntoColumns,
  BalanceableModernRow,
  ModernColumnGroupSlice,
  PDF_COLUMN_METRICS,
} from '../utils/modern-column-balance.helper';
import { resolveUnansweredLegendLabel } from '../utils/results-view.helper';

/** Largura útil da página A4 retrato com as margens laterais de 22 pt. */
const PAGE_CONTENT_WIDTH = 551;
const PAGE_MARGINS: [number, number, number, number] = [22, 26, 22, 34];
const VALUE_FONT_SIZE = 7.5;

interface PdfModernRow extends BalanceableModernRow {
  readonly source: FlattenedChecklistRow;
}

interface GroupedRows {
  readonly groupId: string;
  readonly groupTitle: string;
  readonly rows: readonly FlattenedChecklistRow[];
}

interface PdfModernGroup {
  readonly groupId: string;
  readonly title: string;
  readonly description?: string;
  readonly hasDualRoleColumns: boolean;
  readonly primaryColumnHeader: string;
  readonly secondaryColumnHeader: string;
  readonly rows: readonly PdfModernRow[];
}

/** Atribuição "preenchido por" — `texts.owner` já chega como DisplayName/Nick. */
function buildModernOwnerContent(texts: ResolvedPreviewTexts): Content | null {
  if (!texts.owner) {
    return null;
  }
  return {
    text: [
      {
        text: `${texts.ownerLabel ?? 'Checklist preenchido por'} `,
        color: '#64748B',
      },
      { text: texts.owner, bold: true, color: '#0F172A' },
    ],
    style: 'metaText',
    margin: [0, 4, 0, 2],
  };
}

function buildModernHeaderContent(texts: ResolvedPreviewTexts): Content[] {
  // Sem título "Checklist" no topo: o rodapé e os metadados do PDF já identificam o documento.
  const content: Content[] = [];
  const ownerContent = buildModernOwnerContent(texts);
  if (ownerContent) {
    content.push(ownerContent);
  }
  content.push(
    {
      text: [
        { text: `${texts.generatedAtLabel}: `, bold: true, color: '#475569' },
        { text: texts.generatedAtValue, color: '#0F172A' },
        ...(texts.editionLabel === undefined
          ? []
          : [{ text: `  •  ${texts.editionLabel}`, color: '#64748B' }]),
      ],
      style: 'metaText',
      margin: [0, texts.owner ? 0 : 4, 0, 6],
    },
    {
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: PAGE_CONTENT_WIDTH,
          y2: 0,
          lineWidth: 1.5,
          lineColor: '#0F172A',
        },
      ],
      margin: [0, 0, 0, 10],
    },
  );
  return content;
}

function buildModernScaleLegend(
  orderedScales: ChecklistSchema['scales'],
  texts: ResolvedPreviewTexts,
): Content | null {
  if (orderedScales.length === 0) {
    return null;
  }
  const unansweredLabel = resolveUnansweredLegendLabel(orderedScales, texts);
  const entries = [
    ...(unansweredLabel === null
      ? []
      : [{ text: unansweredLabel, fillColor: '#FFFFFF', color: '#0F172A' }]),
    ...orderedScales.map((scale) => ({
      text: resolveScaleLabel(scale, texts.scales),
      fillColor: scale.color,
      color: scale.contrastColor,
    })),
  ];
  return {
    table: {
      widths: entries.map(() => '*'),
      dontBreakRows: true,
      body: [
        entries.map((entry) => ({
          ...entry,
          bold: true,
          fontSize: 7,
          alignment: 'center' as const,
          margin: [2, 2, 2, 2] as [number, number, number, number],
        })),
      ],
    },
    layout: createTableLayout(),
    margin: [0, 0, 0, 8],
  };
}

function resolveGroupRoleHeaders(
  group: GroupedRows,
  texts: ResolvedPreviewTexts,
  groupSchemaMap: ReadonlyMap<string, ChecklistSchema['groups'][number]>,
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

function toModernGroup(
  group: GroupedRows,
  texts: ResolvedPreviewTexts,
  groupSchemaMap: ReadonlyMap<string, ChecklistSchema['groups'][number]>,
): PdfModernGroup {
  const { primary, secondary } = resolveGroupRoleHeaders(group, texts, groupSchemaMap);
  return {
    groupId: group.groupId,
    title: texts.groups[group.groupId]?.title ?? group.groupTitle,
    description: texts.groups[group.groupId]?.description,
    hasDualRoleColumns: group.rows.some((row) => row.isDualRole),
    primaryColumnHeader: primary,
    secondaryColumnHeader: secondary,
    rows: group.rows.map((source) => ({
      source,
      itemLabel: source.itemLabel,
      valueLabels: source.isDualRole
        ? [source.primaryValueLabel, source.secondaryValueLabel ?? texts.notAnsweredLabel]
        : [source.primaryValueLabel],
    })),
  };
}

function buildGroupBannerCell(
  slice: ModernColumnGroupSlice<PdfModernRow, PdfModernGroup>,
  continuedSuffix: string | undefined,
  colSpan: number,
): TableCell {
  const { group, continuation } = slice;
  const title = continuation && continuedSuffix ? `${group.title} ${continuedSuffix}` : group.title;
  const stack: Content[] = [{ text: title, style: 'groupTitle' }];
  if (!continuation && group.description) {
    stack.push({ text: group.description, style: 'groupDescription', margin: [0, 1, 0, 0] });
  }
  return { stack, colSpan, fillColor: '#F1F5F9' };
}

function buildDualRoleBodyRow(
  row: FlattenedChecklistRow,
  texts: ResolvedPreviewTexts,
  scaleContrastByColor: ReadonlyMap<string, string>,
  primaryColumnHeader: string,
  secondaryColumnHeader: string,
): TableCell[] {
  if (!row.isDualRole) {
    return [
      { text: row.itemLabel, style: 'itemLabel' },
      buildNonDualValueCell(row, texts.notAnsweredLabel, scaleContrastByColor, 2),
      {},
    ];
  }

  const showRoleHint =
    row.primaryRoleLabel !== primaryColumnHeader ||
    (row.secondaryRoleLabel ?? '') !== secondaryColumnHeader;
  return [
    { text: row.itemLabel, style: 'itemLabel' },
    buildValueCell(
      row.primaryValueLabel,
      row.primaryColor,
      texts.notAnsweredLabel,
      scaleContrastByColor,
      showRoleHint ? row.primaryRoleLabel : undefined,
    ),
    buildValueCell(
      row.secondaryValueLabel ?? texts.notAnsweredLabel,
      row.secondaryColor,
      texts.notAnsweredLabel,
      scaleContrastByColor,
      showRoleHint ? row.secondaryRoleLabel : undefined,
    ),
  ];
}

function buildSliceTable(
  slice: ModernColumnGroupSlice<PdfModernRow, PdfModernGroup>,
  texts: ResolvedPreviewTexts,
  scaleContrastByColor: ReadonlyMap<string, string>,
): Content {
  const { hasDualRoleColumns, primaryColumnHeader, secondaryColumnHeader } = slice.group;
  const columnCount = hasDualRoleColumns ? 3 : 2;
  const banner = buildGroupBannerCell(slice, texts.continuedSuffix, columnCount);
  const body: TableCell[][] = [[banner, ...Array.from({ length: columnCount - 1 }, () => ({}))]];

  if (hasDualRoleColumns) {
    body.push([
      { text: '', style: 'colHeader', fillColor: '#F8FAFC' },
      { text: primaryColumnHeader, style: 'colHeader', fillColor: '#F8FAFC' },
      { text: secondaryColumnHeader, style: 'colHeader', fillColor: '#F8FAFC' },
    ]);
    for (const { source } of slice.rows) {
      body.push(
        buildDualRoleBodyRow(
          source,
          texts,
          scaleContrastByColor,
          primaryColumnHeader,
          secondaryColumnHeader,
        ),
      );
    }
  } else {
    for (const { source } of slice.rows) {
      body.push([
        { text: source.itemLabel, style: 'itemLabel' },
        buildNonDualValueCell(source, texts.notAnsweredLabel, scaleContrastByColor),
      ]);
    }
  }

  return {
    table: {
      widths: hasDualRoleColumns ? ['46%', '27%', '27%'] : ['46%', '54%'],
      headerRows: hasDualRoleColumns ? 2 : 1,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      body,
    },
    layout: createTableLayout(),
    margin: [0, 0, 0, 7],
  };
}

/** Constrói o PDF vetorial da Visualização Moderna: A4 retrato em 2 colunas. */
export function buildModernColumnsPdfDocumentDefinition(
  schema: ChecklistSchema,
  rows: readonly FlattenedChecklistRow[],
  texts: ResolvedPreviewTexts,
): TDocumentDefinitions {
  const orderedScales = [...schema.scales].sort((a, b) => a.order - b.order);
  const scaleContrastByColor = new Map<string, string>(
    orderedScales.map((scale) => [scale.color.toUpperCase(), scale.contrastColor]),
  );
  const groupSchemaMap = new Map(schema.groups.map((group) => [group.id, group]));
  const groups = orderGroupedRowsForLanguage(
    groupFlattenedRows(rows),
    schema,
    texts.groupOrders,
  ).map((group) => toModernGroup(group, texts, groupSchemaMap));
  const columns = balanceModernGroupsIntoColumns<PdfModernRow, PdfModernGroup>(
    groups,
    PDF_COLUMN_METRICS,
  );

  const content = buildModernHeaderContent(texts);
  const legend = buildModernScaleLegend(orderedScales, texts);
  if (legend) {
    content.push(legend);
  }
  content.push({
    columns: columns.map((column) => ({
      width: '*',
      stack: column.map((slice) => buildSliceTable(slice, texts, scaleContrastByColor)),
    })),
    columnGap: 10,
  });

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: PAGE_MARGINS,
    info: {
      title: texts.title,
    },
    content,
    footer: (currentPage: number, pageCount: number): Content => ({
      columns: [
        {
          text: texts.title,
          style: 'footerText',
          alignment: 'left',
        },
        {
          text: `Page ${currentPage} / ${pageCount}`,
          style: 'footerText',
          alignment: 'right',
        },
      ],
      margin: [PAGE_MARGINS[0], 8, PAGE_MARGINS[2], 0],
    }),
    defaultStyle: {
      font: 'Roboto',
      fontSize: 8,
      color: '#0F172A',
    },
    styles: {
      metaText: {
        fontSize: 8,
      },
      groupTitle: {
        fontSize: 9,
        bold: true,
        color: '#0F172A',
      },
      groupDescription: {
        fontSize: 7,
        color: '#475569',
      },
      colHeader: {
        fontSize: 7.5,
        bold: true,
        color: '#475569',
      },
      itemLabel: {
        fontSize: 8,
        bold: true,
        color: '#0F172A',
      },
      unansweredText: {
        fontSize: VALUE_FONT_SIZE,
        italics: true,
        color: '#64748B',
      },
      footerText: {
        fontSize: 7,
        color: '#64748B',
      },
    },
  };
}

function groupFlattenedRows(rows: readonly FlattenedChecklistRow[]): readonly GroupedRows[] {
  const groupsMap = new Map<string, { groupTitle: string; rows: FlattenedChecklistRow[] }>();

  for (const row of rows) {
    const existing = groupsMap.get(row.groupId);
    if (existing) {
      existing.rows.push(row);
    } else {
      groupsMap.set(row.groupId, {
        groupTitle: row.groupTitle,
        rows: [row],
      });
    }
  }

  return Array.from(groupsMap.entries()).map(([groupId, entry]) => ({
    groupId,
    groupTitle: entry.groupTitle,
    rows: entry.rows,
  }));
}

function buildValueCell(
  valueLabel: string,
  color: string | undefined,
  notAnsweredLabel: string,
  scaleContrastByColor: ReadonlyMap<string, string>,
  roleHint?: string,
  colSpan?: number,
): TableCell {
  const prefix = roleHint ? `${roleHint}: ` : '';
  if (color) {
    const contrastColor = resolvePdfContrastColor(color, scaleContrastByColor);
    return {
      text: `${prefix}${valueLabel}`,
      fillColor: color,
      color: contrastColor,
      bold: true,
      fontSize: VALUE_FONT_SIZE,
      ...(colSpan ? { colSpan } : {}),
    };
  }

  const isUnanswered = valueLabel === notAnsweredLabel;
  return {
    text: `${prefix}${valueLabel}`,
    style: isUnanswered ? 'unansweredText' : undefined,
    ...(colSpan ? { colSpan } : {}),
  };
}

function buildNonDualValueCell(
  row: FlattenedChecklistRow,
  notAnsweredLabel: string,
  scaleContrastByColor: ReadonlyMap<string, string>,
  colSpan?: number,
): TableCell {
  if (row.primaryColor) {
    return buildValueCell(
      row.primaryValueLabel,
      row.primaryColor,
      notAnsweredLabel,
      scaleContrastByColor,
      undefined,
      colSpan,
    );
  }

  let baseValue = notAnsweredLabel;
  if (row.primaryValueLabel.trim().length > 0) {
    baseValue = row.primaryValueLabel;
  } else if (row.selectedOptionsLabels.length > 0) {
    baseValue = row.selectedOptionsLabels.join(', ');
  }

  const trimmedNote = row.customNote.trim();
  if (trimmedNote.length > 0 && !baseValue.includes(trimmedNote)) {
    return {
      text: [
        { text: baseValue },
        { text: `\n${trimmedNote}`, italics: true, fontSize: 7, color: '#334155' },
      ],
      ...(colSpan ? { colSpan } : {}),
    };
  }

  const isUnanswered = baseValue === notAnsweredLabel && trimmedNote.length === 0;
  return {
    text: baseValue,
    style: isUnanswered ? 'unansweredText' : undefined,
    ...(colSpan ? { colSpan } : {}),
  };
}

function resolvePdfContrastColor(
  hexColor: string,
  scaleContrastByColor: ReadonlyMap<string, string>,
): string {
  const mapped = scaleContrastByColor.get(hexColor.toUpperCase());
  if (mapped) {
    return mapped;
  }

  const normalized = hexColor.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(normalized)) {
    const r = Number.parseInt(normalized.slice(0, 2), 16);
    const g = Number.parseInt(normalized.slice(2, 4), 16);
    const b = Number.parseInt(normalized.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.6 ? '#111827' : '#FFFFFF';
  }

  return '#FFFFFF';
}

function createTableLayout() {
  return {
    hLineWidth: () => 0.4,
    vLineWidth: () => 0.4,
    hLineColor: () => '#CBD5E1',
    vLineColor: () => '#CBD5E1',
    paddingLeft: () => 4,
    paddingRight: () => 4,
    paddingTop: () => 3,
    paddingBottom: () => 3,
  };
}
