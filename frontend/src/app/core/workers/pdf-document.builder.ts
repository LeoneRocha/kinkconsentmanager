import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import {
  ChecklistSchema,
  ExportSummaryLayout,
  FlattenedChecklistRow,
  ResolvedPreviewTexts,
  ResolvedProfileExportSection,
} from '../models';
import { buildClassicPdfDocumentDefinition } from './pdf-classic-layout.builder';
import { rolePairToLegacyKey } from '../models/enums';
import { orderGroupedRowsForLanguage } from '../utils/group-order.helpers';
import { resolveScaleLabel } from '../models/checklist-options.helpers';

interface GroupedRows {
  readonly groupId: string;
  readonly groupTitle: string;
  readonly rows: readonly FlattenedChecklistRow[];
}

/**
 * Constrói a definição declarativa do documento `pdfmake` de acordo com o layout selecionado.
 * - `modern`: tabelas detalhadas com pílulas/células coloridas (retrato).
 * - `classic`: folha multicamadas com bolinhas (paisagem), espelhando o PNG Classic.
 *
 * O layout Classic é contrato fixo alinhado ao PNG; alterações exigem aprovação explícita
 * (ver `CLASSIC_PDF_LAYOUT_CONTRACT` e testes em `pdf-classic-layout.builder.spec.ts`).
 */
export function buildPdfDocumentDefinition(
  schema: ChecklistSchema,
  rows: readonly FlattenedChecklistRow[],
  texts: ResolvedPreviewTexts,
  layout: ExportSummaryLayout = 'modern',
): TDocumentDefinitions {
  const definition =
    layout === 'classic'
      ? buildClassicPdfDocumentDefinition(schema, rows, texts)
      : buildModernPdfDocumentDefinition(schema, rows, texts);

  if (texts.profileSection && Array.isArray(definition.content)) {
    appendPdfProfilePage(definition.content, texts.profileSection);
  }

  return definition;
}

function appendPdfProfilePage(content: Content[], profile: ResolvedProfileExportSection): void {
  const pageStack: Content[] = [
    {
      text: profile.title,
      fontSize: 15,
      bold: true,
      color: '#0F172A',
      margin: [0, 0, 0, 8],
    },
  ];

  const body: TableCell[][] = [
    [
      {
        text: profile.fieldHeader,
        bold: true,
        fontSize: 8.5,
        color: '#475569',
        fillColor: '#F8FAFC',
      },
      {
        text: profile.valueHeader,
        bold: true,
        fontSize: 8.5,
        color: '#475569',
        fillColor: '#F8FAFC',
      },
    ],
    ...profile.fields.map((field) => [
      { text: field.label, bold: true, fontSize: 9.5, color: '#0F172A' },
      { text: field.value, fontSize: 9.5, color: '#0F172A' },
    ]),
  ];

  pageStack.push({
    table: {
      widths: ['36%', '64%'],
      headerRows: 1,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      body,
    },
    layout: createTableLayout(),
  });

  content.push({
    stack: pageStack,
    pageBreak: 'before',
  });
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
          x2: 531,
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
  return {
    table: {
      widths: orderedScales.map(() => '*'),
      dontBreakRows: true,
      body: [
        orderedScales.map((scale) => ({
          text: resolveScaleLabel(scale, texts.scales),
          fillColor: scale.color,
          color: scale.contrastColor,
          bold: true,
          fontSize: 8.5,
          alignment: 'center' as const,
          margin: [4, 4, 4, 4] as [number, number, number, number],
        })),
      ],
    },
    layout: createTableLayout(),
    margin: [0, 0, 0, 14],
  };
}

function buildGroupBannerCell(
  groupTitle: string,
  groupDescription: string | undefined,
  colSpan: number,
): TableCell {
  if (groupDescription) {
    return {
      stack: [
        { text: groupTitle, style: 'groupTitle' },
        { text: groupDescription, style: 'groupDescription', margin: [0, 2, 0, 0] },
      ],
      colSpan,
      fillColor: '#F1F5F9',
      margin: [6, 6, 6, 6],
    };
  }
  return {
    text: groupTitle,
    style: 'groupTitle',
    colSpan,
    fillColor: '#F1F5F9',
    margin: [6, 6, 6, 6],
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

function buildDualRoleGroupTable(
  group: GroupedRows,
  texts: ResolvedPreviewTexts,
  groupSchemaMap: ReadonlyMap<string, ChecklistSchema['groups'][number]>,
  scaleContrastByColor: ReadonlyMap<string, string>,
): Content {
  const groupTitle = texts.groups[group.groupId]?.title ?? group.groupTitle;
  const groupDescription = texts.groups[group.groupId]?.description;
  const { primary: primaryColumnHeader, secondary: secondaryColumnHeader } =
    resolveGroupRoleHeaders(group, texts, groupSchemaMap);

  const body: TableCell[][] = [
    [buildGroupBannerCell(groupTitle, groupDescription, 3), {}, {}],
    [
      { text: '', style: 'colHeader', fillColor: '#F8FAFC' },
      { text: primaryColumnHeader, style: 'colHeader', fillColor: '#F8FAFC' },
      { text: secondaryColumnHeader, style: 'colHeader', fillColor: '#F8FAFC' },
    ],
  ];

  for (const row of group.rows) {
    body.push(
      buildModernDualRoleBodyRow(
        row,
        texts,
        scaleContrastByColor,
        primaryColumnHeader,
        secondaryColumnHeader,
      ),
    );
  }

  return {
    table: {
      widths: ['46%', '27%', '27%'],
      headerRows: 2,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      body,
    },
    layout: createTableLayout(),
    margin: [0, 0, 0, 12],
  };
}

function buildModernDualRoleBodyRow(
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

function buildSingleColumnGroupTable(
  group: GroupedRows,
  texts: ResolvedPreviewTexts,
  scaleContrastByColor: ReadonlyMap<string, string>,
): Content {
  const groupTitle = texts.groups[group.groupId]?.title ?? group.groupTitle;
  const groupDescription = texts.groups[group.groupId]?.description;
  const body: TableCell[][] = [[buildGroupBannerCell(groupTitle, groupDescription, 2), {}]];

  for (const row of group.rows) {
    body.push([
      { text: row.itemLabel, style: 'itemLabel' },
      buildNonDualValueCell(row, texts.notAnsweredLabel, scaleContrastByColor),
    ]);
  }

  return {
    table: {
      widths: ['46%', '54%'],
      headerRows: 1,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      body,
    },
    layout: createTableLayout(),
    margin: [0, 0, 0, 12],
  };
}

function appendModernGroupTables(
  content: Content[],
  groupedRows: readonly GroupedRows[],
  texts: ResolvedPreviewTexts,
  groupSchemaMap: ReadonlyMap<string, ChecklistSchema['groups'][number]>,
  scaleContrastByColor: ReadonlyMap<string, string>,
): void {
  for (const group of groupedRows) {
    const hasDualRoleColumns = group.rows.some((row) => row.isDualRole);
    content.push(
      hasDualRoleColumns
        ? buildDualRoleGroupTable(group, texts, groupSchemaMap, scaleContrastByColor)
        : buildSingleColumnGroupTable(group, texts, scaleContrastByColor),
    );
  }
}

function buildModernPdfDocumentDefinition(
  schema: ChecklistSchema,
  rows: readonly FlattenedChecklistRow[],
  texts: ResolvedPreviewTexts,
): TDocumentDefinitions {
  const orderedScales = [...schema.scales].sort((a, b) => a.order - b.order);
  const scaleContrastByColor = new Map<string, string>(
    orderedScales.map((scale) => [scale.color.toUpperCase(), scale.contrastColor]),
  );
  const groupSchemaMap = new Map(schema.groups.map((group) => [group.id, group]));
  const groupedRows = orderGroupedRowsForLanguage(
    groupFlattenedRows(rows),
    schema,
    texts.groupOrders,
  );

  const content = buildModernHeaderContent(texts);
  const legend = buildModernScaleLegend(orderedScales, texts);
  if (legend) {
    content.push(legend);
  }
  appendModernGroupTables(content, groupedRows, texts, groupSchemaMap, scaleContrastByColor);

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [32, 36, 32, 44],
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
      margin: [32, 12, 32, 0],
    }),
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9.5,
      color: '#0F172A',
    },
    styles: {
      metaText: {
        fontSize: 8.5,
      },
      groupTitle: {
        fontSize: 10.5,
        bold: true,
        color: '#0F172A',
      },
      groupDescription: {
        fontSize: 8.5,
        color: '#475569',
      },
      colHeader: {
        fontSize: 8.5,
        bold: true,
        color: '#475569',
      },
      itemLabel: {
        fontSize: 9.5,
        bold: true,
        color: '#0F172A',
      },
      unansweredText: {
        fontSize: 9,
        italics: true,
        color: '#64748B',
      },
      footerText: {
        fontSize: 8,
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
      fontSize: 9,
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
        { text: `\n${trimmedNote}`, italics: true, fontSize: 8.5, color: '#334155' },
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
    hLineWidth: () => 0.5,
    vLineWidth: () => 0.5,
    hLineColor: () => '#CBD5E1',
    vLineColor: () => '#CBD5E1',
    paddingLeft: () => 6,
    paddingRight: () => 6,
    paddingTop: () => 5,
    paddingBottom: () => 5,
  };
}
