import type { ContentColumns } from 'pdfmake/interfaces';
import { FlattenedChecklistRow, ResolvedPreviewTexts } from '../models';
import { ChecklistRolePairType } from '../models/enums';
import { buildGroup, buildSchema } from '../testing/checklist-schema.fixtures';
import { TEST_OPT_OUT_LABELS } from '../testing/opt-out-labels.fixtures';
import { buildModernColumnsPdfDocumentDefinition } from './pdf-modern-columns-layout.builder';

const SCHEMA = buildSchema({
  groups: [
    buildGroup({
      id: 'g1',
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: Array.from({ length: 8 }, (_, index) => ({ id: `i${index}` })),
    }),
  ],
});

const ROWS: readonly FlattenedChecklistRow[] = Array.from({ length: 8 }, (_, index) => ({
  groupId: 'g1',
  groupTitle: 'Informações',
  itemId: `i${index}`,
  itemLabel: `Observação ${index}`,
  isDualRole: false,
  primaryRoleLabel: 'Geral',
  primaryValueLabel: 'Sim',
  selectedOptionsLabels: [],
  customNote: index === 7 ? 'Nota livre' : '',
}));

const TEXTS: ResolvedPreviewTexts = {
  title: 'Checklist',
  schemaVersionLabel: '3.1',
  generatedAtLabel: 'Gerado em',
  generatedAtValue: '2026-12-27',
  notAnsweredLabel: 'Não respondido',
  otherLabel: 'Outro',
  optOutLabels: TEST_OPT_OUT_LABELS,
  continuedSuffix: '(continuação)',
  scales: {},
  roles: {},
  groups: {},
  items: {},
  options: {},
};

describe('pdf-modern-columns-layout.builder', () => {
  // Cenário: PDF da Visualização Moderna.
  // Objetivo: A4 retrato em 2 colunas, com a categoria dividida marcada como continuação e a nota livre mantida.
  it('should build an A4 portrait PDF with two columns and a continuation header', () => {
    // Act
    const doc = buildModernColumnsPdfDocumentDefinition(SCHEMA, ROWS, TEXTS);

    // Assert
    expect(doc.pageSize).toBe('A4');
    expect(doc.pageOrientation).toBe('portrait');
    const content = doc.content as unknown as ContentColumns[];
    const columns = content.at(-1)!.columns;
    expect(columns).toHaveLength(2);
    const [left, right] = columns.map((column) => JSON.stringify(column));
    expect(left).toContain('"Informações"');
    expect(left).not.toContain('(continuação)');
    expect(right).toContain('Informações (continuação)');
    expect(right).toContain('Nota livre');
  });
});
