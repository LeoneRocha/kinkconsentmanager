import {
  ChecklistSchema,
  ExportSummaryLayout,
  FlattenedChecklistRow,
  ResolvedPreviewTexts,
  resolveOrderedScales,
  resolveScaleLabel,
} from '../models';
import { BackgroundTaskStage, ExportCsvWorkerRequest } from './background-task-worker.types';
import { formatNonScaleTextValue, groupRowsByCategory } from './xlsx/xlsx-workbook.types';
import { rolePairToLegacyKey } from '../models/enums';
import { orderGroupedRowsForLanguage } from '../utils/group-order.helpers';

const UTF8_BOM = '\uFEFF';

export interface CsvExportLabels {
  readonly itemHeader: string;
  readonly valueHeader: string;
  readonly legendTitle: string;
  readonly layoutLabel?: string;
}

export interface CsvExportContext {
  readonly schema?: ChecklistSchema;
  readonly texts?: ResolvedPreviewTexts;
  readonly layout?: ExportSummaryLayout;
  readonly labels?: CsvExportLabels;
}

const DEFAULT_CSV_LABELS: CsvExportLabels = {
  itemHeader: 'Prática / Item',
  valueHeader: 'Resposta',
  legendTitle: 'Legenda da Escala',
};

/**
 * Constrói o conteúdo CSV RFC-4180 com BOM UTF-8 espelhando o relatório tabular do Excel (`.xlsx`),
 * agrupado por categoria com título, metadados, legenda das escalas e cabeçalhos localizados.
 * Compartilhado entre `CsvExportService` e o processador dedicado de CSV.
 */
export function buildCsvContentFromRows(
  rows: readonly FlattenedChecklistRow[],
  context?: CsvExportContext,
): string {
  const labels = context?.labels ?? DEFAULT_CSV_LABELS;
  const texts = context?.texts;
  const schema = context?.schema;
  const lines: string[] = [];

  const pushCsvRow = (cells: readonly string[]): void => {
    lines.push(cells.map((cell) => escapeCsvCell(cell)).join(','));
  };

  if (texts) {
    appendCsvDocumentHeader(pushCsvRow, texts, labels);
  }

  if (schema && texts) {
    appendCsvLegend(lines, pushCsvRow, schema, texts, labels);
  }

  const groupSchemaMap = schema
    ? new Map(schema.groups.map((group) => [group.id, group]))
    : undefined;
  const groupedRows = orderGroupedRowsForLanguage(
    groupRowsByCategory(rows),
    schema,
    texts?.groupOrders,
  );
  const notAnsweredLabel = texts?.notAnsweredLabel ?? '';

  for (const group of groupedRows) {
    appendCsvGroupSection(
      lines,
      pushCsvRow,
      group,
      groupSchemaMap,
      texts,
      labels,
      notAnsweredLabel,
    );
  }

  if (texts?.profileSection) {
    appendCsvProfileSection(lines, pushCsvRow, texts.profileSection);
  }

  return `${UTF8_BOM}${lines.join('\r\n')}`;
}

function appendCsvProfileSection(
  lines: string[],
  pushCsvRow: (cells: readonly string[]) => void,
  profile: NonNullable<ResolvedPreviewTexts['profileSection']>,
): void {
  if (lines.length > 0) {
    lines.push('');
  }
  pushCsvRow([profile.title]);
  pushCsvRow([profile.fieldHeader, profile.valueHeader]);
  for (const field of profile.fields) {
    pushCsvRow([field.label, field.value]);
  }
}

function appendCsvDocumentHeader(
  pushCsvRow: (cells: readonly string[]) => void,
  texts: NonNullable<CsvExportContext['texts']>,
  labels: CsvExportLabels,
): void {
  const layoutSuffix =
    labels.layoutLabel && labels.layoutLabel.trim().length > 0
      ? `  •  ${labels.layoutLabel.trim()}`
      : '';
  // texts.owner = DisplayName/Nick (montado na página de export antes do worker).
  if (texts.owner && texts.owner.trim().length > 0) {
    pushCsvRow([`${texts.ownerLabel ?? 'Checklist preenchido por'} ${texts.owner.trim()}`]);
  }
  const editionSuffix = texts.editionLabel === undefined ? '' : `  •  ${texts.editionLabel}`;
  pushCsvRow([
    `${texts.generatedAtLabel}: ${texts.generatedAtValue}${editionSuffix}${layoutSuffix}`,
  ]);
}

function appendCsvLegend(
  lines: string[],
  pushCsvRow: (cells: readonly string[]) => void,
  schema: NonNullable<CsvExportContext['schema']>,
  texts: NonNullable<CsvExportContext['texts']>,
  labels: CsvExportLabels,
): void {
  const orderedScales = resolveOrderedScales(schema.scales);
  const legendEntries = orderedScales.map((scale) => resolveScaleLabel(scale, texts.scales));
  legendEntries.push(texts.notAnsweredLabel);

  lines.push('');
  pushCsvRow([labels.legendTitle]);
  for (let i = 0; i < legendEntries.length; i += 3) {
    const chunk = legendEntries.slice(i, i + 3);
    pushCsvRow([chunk[0] ?? '', chunk[1] ?? '', chunk[2] ?? '']);
  }
}

function appendCsvGroupSection(
  lines: string[],
  pushCsvRow: (cells: readonly string[]) => void,
  group: {
    readonly groupId: string;
    readonly groupTitle: string;
    readonly rows: readonly FlattenedChecklistRow[];
  },
  groupSchemaMap: ReadonlyMap<string, ChecklistSchema['groups'][number]> | undefined,
  texts: CsvExportContext['texts'],
  labels: CsvExportLabels,
  notAnsweredLabel: string,
): void {
  if (lines.length > 0) {
    lines.push('');
  }

  const schemaGroup = groupSchemaMap?.get(group.groupId);
  const groupTitle = texts?.groups[group.groupId]?.title ?? group.groupTitle;
  const groupDescription = texts?.groups[group.groupId]?.description;

  pushCsvRow([groupTitle]);
  if (groupDescription && groupDescription.trim().length > 0) {
    pushCsvRow([groupDescription]);
  }

  const hasDualRoleColumns = group.rows.some((row) => row.isDualRole);
  const groupRoles =
    schemaGroup && texts ? texts.roles[rolePairToLegacyKey(schemaGroup.rolePairId)] : undefined;
  const firstDualRow = group.rows.find((row) => row.isDualRole);
  const primaryColumnHeader =
    groupRoles?.primary ?? firstDualRow?.primaryRoleLabel ?? labels.valueHeader;
  const secondaryColumnHeader = groupRoles?.secondary ?? firstDualRow?.secondaryRoleLabel ?? '';

  if (hasDualRoleColumns) {
    pushCsvRow([labels.itemHeader, primaryColumnHeader, secondaryColumnHeader]);
  } else {
    pushCsvRow([labels.itemHeader, labels.valueHeader]);
  }

  for (const row of group.rows) {
    appendCsvDataRow(pushCsvRow, row, primaryColumnHeader, secondaryColumnHeader, notAnsweredLabel);
  }
}

function appendCsvDataRow(
  pushCsvRow: (cells: readonly string[]) => void,
  row: FlattenedChecklistRow,
  primaryColumnHeader: string,
  secondaryColumnHeader: string,
  notAnsweredLabel: string,
): void {
  if (row.isDualRole) {
    const showRoleHint =
      row.primaryRoleLabel !== primaryColumnHeader ||
      (row.secondaryRoleLabel ?? '') !== secondaryColumnHeader;
    const primaryText =
      showRoleHint && row.primaryRoleLabel
        ? `${row.primaryRoleLabel}: ${row.primaryValueLabel}`
        : row.primaryValueLabel;
    const secondaryRaw = row.secondaryValueLabel ?? notAnsweredLabel;
    const secondaryText =
      showRoleHint && row.secondaryRoleLabel
        ? `${row.secondaryRoleLabel}: ${secondaryRaw}`
        : secondaryRaw;
    pushCsvRow([row.itemLabel, primaryText, secondaryText]);
    return;
  }

  if (row.primaryColor) {
    pushCsvRow([row.itemLabel, row.primaryValueLabel]);
    return;
  }

  pushCsvRow([row.itemLabel, formatNonScaleTextValue(row, notAnsweredLabel)]);
}

/**
 * Processador específico para requisições de exportação CSV em background.
 */
export function processCsvExportPayload(
  request: ExportCsvWorkerRequest,
  onProgress?: (stage: BackgroundTaskStage, progress: number) => void,
): string {
  onProgress?.('preparing', 30);
  onProgress?.('building', 70);
  const content = buildCsvContentFromRows(request.rows, request.context);
  onProgress?.('complete', 100);
  return content;
}

function escapeCsvCell(value = ''): string {
  if (value.includes(',') || value.includes('"') || value.includes('\r') || value.includes('\n')) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}
