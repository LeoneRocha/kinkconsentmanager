import { ExportSummaryLayout, ResolvedProfileExportSection } from '../models';
import { ExportXlsxWorkerRequest } from './background-task-worker.types';
import {
  buildXlsxStylesXml,
  classicXlsxLayoutProcessor,
  FIRST_DYNAMIC_SCALE_STYLE_INDEX,
  modernXlsxLayoutProcessor,
  packageXlsxWorkbook,
  serializeXlsxWorksheetXml,
  XLSX_STYLES,
  XlsxBuildStage,
  XlsxLayoutProcessor,
  XlsxRowSpec,
  XlsxSheetConfig,
  XlsxWorkbookBuildInput,
} from './xlsx';

export type {
  XlsxBuildStage,
  XlsxExportLabels,
  XlsxLayoutProcessor,
  XlsxWorkbookBuildInput,
} from './xlsx';

/**
 * Registro desacoplado de processadores de layout para exportação Excel `.xlsx`.
 */
export const XLSX_LAYOUT_PROCESSORS: Readonly<Record<ExportSummaryLayout, XlsxLayoutProcessor>> = {
  modern: modernXlsxLayoutProcessor,
  classic: classicXlsxLayoutProcessor,
};

/**
 * Orquestra a construção da planilha `.xlsx` delegando o layout selecionado para o
 * respectivo `XlsxLayoutProcessor` e serializando estilos, planilha e pacote ZIP OOXML.
 */
export function buildStyledXlsxWorkbook(
  input: XlsxWorkbookBuildInput,
  onProgress?: (stage: XlsxBuildStage, progress: number) => void,
): Uint8Array {
  onProgress?.('preparing', 20);

  const orderedScales = [...input.schema.scales].sort((a, b) => a.order - b.order);
  const scaleStyleByColor = new Map<string, number>();
  orderedScales.forEach((scale, idx) => {
    scaleStyleByColor.set(scale.color.toUpperCase(), FIRST_DYNAMIC_SCALE_STYLE_INDEX + idx);
  });

  onProgress?.('building', 55);

  const processor = XLSX_LAYOUT_PROCESSORS[input.layout] ?? modernXlsxLayoutProcessor;
  const sheet = processor.buildSheet({
    input,
    orderedScales,
    scaleStyleByColor,
  });

  onProgress?.('packaging', 85);

  const stylesXml = buildXlsxStylesXml(orderedScales, processor.layout === 'classic');
  const worksheetXml = serializeXlsxWorksheetXml(sheet);
  const extraSheets = input.texts.profileSection
    ? [
        {
          name: input.texts.profileSection.sheetName,
          xml: serializeXlsxWorksheetXml(buildProfileXlsxSheet(input.texts.profileSection), false),
        },
      ]
    : [];
  const archive = packageXlsxWorkbook(stylesXml, worksheetXml, extraSheets);

  onProgress?.('complete', 100);
  return archive;
}

function buildProfileXlsxSheet(profile: ResolvedProfileExportSection): XlsxSheetConfig {
  const rows: XlsxRowSpec[] = [];
  let rowIndex = 1;

  rows.push({
    rowIndex,
    height: 28,
    cells: [
      { col: 1, value: profile.title, styleId: XLSX_STYLES.TITLE },
      { col: 2, value: '', styleId: XLSX_STYLES.TITLE },
    ],
  });
  const merges: string[] = [`A${rowIndex}:B${rowIndex}`];
  rowIndex += 1;

  if (profile.capturedAtLabel && profile.capturedAtValue) {
    rows.push({
      rowIndex,
      height: 20,
      cells: [
        {
          col: 1,
          value: `${profile.capturedAtLabel}: ${profile.capturedAtValue}`,
          styleId: XLSX_STYLES.META,
        },
        { col: 2, value: '', styleId: XLSX_STYLES.META },
      ],
    });
    merges.push(`A${rowIndex}:B${rowIndex}`);
    rowIndex += 1;
  }

  rows.push({
    rowIndex,
    height: 22,
    cells: [
      { col: 1, value: profile.fieldHeader, styleId: XLSX_STYLES.COL_HEADER_LEFT },
      { col: 2, value: profile.valueHeader, styleId: XLSX_STYLES.COL_HEADER_LEFT },
    ],
  });
  const freezeTopRows = rowIndex;
  rowIndex += 1;

  for (const field of profile.fields) {
    rows.push({
      rowIndex,
      height: 22,
      cells: [
        { col: 1, value: field.label, styleId: XLSX_STYLES.ITEM_LABEL },
        { col: 2, value: field.value, styleId: XLSX_STYLES.TEXT_VALUE },
      ],
    });
    rowIndex += 1;
  }

  return {
    colWidths: [34, 62],
    freezeTopRows,
    landscape: false,
    rows,
    merges,
  };
}

/**
 * Processador específico para requisições de exportação XLSX enviadas ao Web Worker.
 */
export function processXlsxExportPayload(
  request: ExportXlsxWorkerRequest,
  onProgress?: (stage: XlsxBuildStage, progress: number) => void,
): Uint8Array {
  return buildStyledXlsxWorkbook(
    {
      schema: request.schema,
      rows: request.rows,
      texts: request.texts,
      layout: request.layout,
      labels: request.labels,
    },
    onProgress,
  );
}
