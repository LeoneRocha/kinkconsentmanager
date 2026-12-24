import { TEST_OPT_OUT_LABELS } from '../testing/opt-out-labels.fixtures';
import { ChecklistSchema, FlattenedChecklistRow, ResolvedPreviewTexts } from '../models';
import {
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';
import { buildGroup } from '../testing/checklist-schema.fixtures';
import { buildCsvContentFromRows } from './csv-export.processor';
import { buildPdfDocumentDefinition } from './pdf-document.builder';
import { XLSX_LAYOUT_PROCESSORS } from './xlsx-export.processor';
import { XlsxExportLabels } from './xlsx/xlsx-workbook.types';

const TITLE_ALPHA = 'Alpha Title';
const TITLE_BRAVO = 'Bravo Title';
const TITLE_CHARLIE = 'Charlie Title';
const GROUP_ALPHA = 'grp_alpha';
const GROUP_BRAVO = 'grp_bravo';
const GROUP_CHARLIE = 'grp_charlie';
const EDITION_LABEL = 'Complete Edition';

const LABELS: XlsxExportLabels = {
  itemHeader: 'Practice',
  valueHeader: 'Response',
  legendTitle: 'Scale Legend',
  layoutLabel: 'View',
};

function buildSchema(versionType: ChecklistVersionType): ChecklistSchema {
  const groupIds = [GROUP_ALPHA, GROUP_BRAVO, GROUP_CHARLIE];
  return {
    schemaVersion: '1.0.0',
    versionType,
    scales: [
      {
        id: ChecklistScaleLevelType.Enjoy,
        order: 1,
        color: '#388E3C',
        contrastColor: '#FFFFFF',
        icon: 'pi pi-check',
      },
    ],
    groups: groupIds.map((id, index) =>
      buildGroup({
        id,
        order: index + 1,
        defaultDualRole: false,
        rolePairId: ChecklistRolePairType.General,
        items: [{ id: `item_${id}`, type: ChecklistQuestionType.ScaleMatrix }],
      }),
    ),
  };
}

function buildTexts(editionLabel?: string): ResolvedPreviewTexts {
  return {
    title: 'Checklist',
    schemaVersionLabel: 'Schema',
    generatedAtLabel: 'Generated',
    generatedAtValue: '2026-12-22',
    notAnsweredLabel: 'Not answered',
    otherLabel: 'Other',
    optOutLabels: TEST_OPT_OUT_LABELS,
    scales: { enjoy: 'Enjoy' },
    roles: { general: { primary: 'General' } },
    groups: {
      [GROUP_ALPHA]: { title: TITLE_ALPHA },
      [GROUP_BRAVO]: { title: TITLE_BRAVO },
      [GROUP_CHARLIE]: { title: TITLE_CHARLIE },
    },
    items: {
      [`item_${GROUP_ALPHA}`]: { label: 'Item alpha' },
      [`item_${GROUP_BRAVO}`]: { label: 'Item bravo' },
      [`item_${GROUP_CHARLIE}`]: { label: 'Item charlie' },
    },
    options: {},
    ...(editionLabel === undefined ? {} : { editionLabel }),
  };
}

function buildRows(): readonly FlattenedChecklistRow[] {
  const titles: Record<string, string> = {
    [GROUP_ALPHA]: TITLE_ALPHA,
    [GROUP_BRAVO]: TITLE_BRAVO,
    [GROUP_CHARLIE]: TITLE_CHARLIE,
  };
  // As linhas chegam na ordem do catálogo (alpha, bravo, charlie).
  return [GROUP_ALPHA, GROUP_BRAVO, GROUP_CHARLIE].map((groupId) => ({
    groupId,
    groupTitle: titles[groupId],
    itemId: `item_${groupId}`,
    itemLabel: `Item ${groupId}`,
    isDualRole: false,
    primaryRoleLabel: 'General',
    primaryValueLabel: 'Enjoy',
    primaryColor: '#388E3C',
    selectedOptionsLabels: [],
    customNote: '',
  }));
}

describe('edition label in the export workers', () => {
  const csvContext = (texts: ResolvedPreviewTexts) => ({
    schema: buildSchema(ChecklistVersionType.Complete),
    texts,
    layout: 'modern' as const,
    labels: {
      itemHeader: 'Practice',
      valueHeader: 'Response',
      legendTitle: 'Legend',
      layoutLabel: 'View',
    },
  });

  // Cenário: textos resolvidos com o rótulo da edição, e outros sem ele.
  // Objetivo: o CSV mostra o rótulo no cabeçalho só quando ele vem no payload.
  it('should print the edition label in the CSV header only when provided', () => {
    // Act
    const withLabel = buildCsvContentFromRows(buildRows(), csvContext(buildTexts(EDITION_LABEL)));
    const withoutLabel = buildCsvContentFromRows(buildRows(), csvContext(buildTexts()));

    // Assert
    expect(withLabel).toContain(`2026-12-22  •  ${EDITION_LABEL}`);
    expect(withoutLabel).not.toContain(EDITION_LABEL);
  });

  // Cenário: PDF Moderno e Classic com e sem o rótulo da edição.
  // Objetivo: o rótulo aparece no cabeçalho e, sem ele, o documento não o contém.
  it.each(['modern', 'classic'] as const)(
    'should print the edition label in the %s PDF header only when provided',
    (layout) => {
      // Act
      const schema = buildSchema(ChecklistVersionType.Complete);
      const withLabel = buildPdfDocumentDefinition(
        schema,
        buildRows(),
        buildTexts(EDITION_LABEL),
        layout,
      );
      const withoutLabel = buildPdfDocumentDefinition(schema, buildRows(), buildTexts(), layout);

      // Assert
      expect(JSON.stringify(withLabel.content)).toContain(EDITION_LABEL);
      expect(JSON.stringify(withoutLabel.content)).not.toContain(EDITION_LABEL);
    },
  );

  // Cenário: planilha Moderna e Classic com e sem o rótulo da edição.
  // Objetivo: o rótulo aparece na linha de metadados e, sem ele, a planilha não o contém.
  it.each(['modern', 'classic'] as const)(
    'should print the edition label in the %s XLSX header only when provided',
    (layout) => {
      // Arrange
      const schema = buildSchema(ChecklistVersionType.Complete);
      const build = (texts: ResolvedPreviewTexts) =>
        XLSX_LAYOUT_PROCESSORS[layout].buildSheet({
          input: { schema, rows: buildRows(), texts, layout, labels: LABELS },
          orderedScales: schema.scales,
          scaleStyleByColor: new Map<string, number>([['#388E3C', 0]]),
        });

      // Act
      const withLabel = JSON.stringify(build(buildTexts(EDITION_LABEL)));
      const withoutLabel = JSON.stringify(build(buildTexts()));

      // Assert
      expect(withLabel).toContain(EDITION_LABEL);
      expect(withoutLabel).not.toContain(EDITION_LABEL);
    },
  );
});
