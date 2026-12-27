import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import {
  ChecklistSchema,
  ExportSummaryLayout,
  FlattenedChecklistRow,
  ResolvedPreviewTexts,
  ResolvedProfileExportSection,
} from '../models';
import { buildClassicPdfDocumentDefinition } from './pdf-classic-layout.builder';
import { buildModernColumnsPdfDocumentDefinition } from './pdf-modern-columns-layout.builder';

/**
 * Constrói a definição declarativa do documento `pdfmake` de acordo com o layout selecionado.
 * - `modern`: tabelas detalhadas com células coloridas em 2 colunas (retrato).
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
      : buildModernColumnsPdfDocumentDefinition(schema, rows, texts);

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
