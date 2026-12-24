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
const LANGUAGE_ORDERS = { [GROUP_ALPHA]: 3, [GROUP_BRAVO]: 1, [GROUP_CHARLIE]: 2 };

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

function buildTexts(groupOrders?: Readonly<Record<string, number>>): ResolvedPreviewTexts {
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
    ...(groupOrders ? { groupOrders } : {}),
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

/** Posições (índices) dos três títulos no texto serializado, na ordem alpha, bravo, charlie. */
function titlePositions(serialized: string): readonly number[] {
  return [TITLE_ALPHA, TITLE_BRAVO, TITLE_CHARLIE].map((title) => serialized.indexOf(title));
}

describe('group order by language in the export workers', () => {
  // Cenário: payload com groupOrders (bravo 1, charlie 2, alpha 3) e linhas na ordem do catálogo.
  // Objetivo: o CSV lista os grupos na ordem do idioma.
  it('should order CSV groups by groupOrders', () => {
    // Act
    const csv = buildCsvContentFromRows(buildRows(), {
      schema: buildSchema(ChecklistVersionType.Minimal),
      texts: buildTexts(LANGUAGE_ORDERS),
      layout: 'modern',
      labels: {
        itemHeader: 'Practice',
        valueHeader: 'Response',
        legendTitle: 'Legend',
        layoutLabel: 'View',
      },
    });

    // Assert
    const [alpha, bravo, charlie] = titlePositions(csv);
    expect(bravo).toBeGreaterThan(-1);
    expect(bravo).toBeLessThan(charlie);
    expect(charlie).toBeLessThan(alpha);
  });

  // Cenário: payload sem groupOrders.
  // Objetivo: o CSV mantém a ordem do catálogo.
  it('should keep the catalog order in CSV when groupOrders is absent', () => {
    // Act
    const csv = buildCsvContentFromRows(buildRows(), {
      schema: buildSchema(ChecklistVersionType.Minimal),
      texts: buildTexts(),
      layout: 'modern',
      labels: {
        itemHeader: 'Practice',
        valueHeader: 'Response',
        legendTitle: 'Legend',
        layoutLabel: 'View',
      },
    });

    // Assert
    const [alpha, bravo, charlie] = titlePositions(csv);
    expect(alpha).toBeLessThan(bravo);
    expect(bravo).toBeLessThan(charlie);
  });

  // Cenário: schema UserCustom com groupOrders no payload.
  // Objetivo: UserCustom usa só o order do catálogo.
  it('should ignore groupOrders in CSV for UserCustom checklists', () => {
    // Act
    const csv = buildCsvContentFromRows(buildRows(), {
      schema: buildSchema(ChecklistVersionType.UserCustom),
      texts: buildTexts(LANGUAGE_ORDERS),
      layout: 'modern',
      labels: {
        itemHeader: 'Practice',
        valueHeader: 'Response',
        legendTitle: 'Legend',
        layoutLabel: 'View',
      },
    });

    // Assert
    const [alpha, bravo, charlie] = titlePositions(csv);
    expect(alpha).toBeLessThan(bravo);
    expect(bravo).toBeLessThan(charlie);
  });

  // Cenário: PDF Moderno e Classic com groupOrders.
  // Objetivo: o documento lista os grupos na ordem do idioma.
  it.each(['modern', 'classic'] as const)('should order %s PDF groups by groupOrders', (layout) => {
    // Act
    const definition = buildPdfDocumentDefinition(
      buildSchema(ChecklistVersionType.Minimal),
      buildRows(),
      buildTexts(LANGUAGE_ORDERS),
      layout,
    );

    // Assert
    const [alpha, bravo, charlie] = titlePositions(JSON.stringify(definition.content));
    expect(bravo).toBeGreaterThan(-1);
    expect(bravo).toBeLessThan(charlie);
    expect(charlie).toBeLessThan(alpha);
  });

  // Cenário: PDF sem groupOrders.
  // Objetivo: mantém a ordem do catálogo.
  it.each(['modern', 'classic'] as const)(
    'should keep the catalog order in %s PDF when groupOrders is absent',
    (layout) => {
      // Act
      const definition = buildPdfDocumentDefinition(
        buildSchema(ChecklistVersionType.Minimal),
        buildRows(),
        buildTexts(),
        layout,
      );

      // Assert
      const [alpha, bravo, charlie] = titlePositions(JSON.stringify(definition.content));
      expect(alpha).toBeLessThan(bravo);
      expect(bravo).toBeLessThan(charlie);
    },
  );

  // Cenário: planilha Moderna e Classic com groupOrders.
  // Objetivo: as linhas da planilha seguem a ordem do idioma.
  it.each(['modern', 'classic'] as const)(
    'should order %s XLSX groups by groupOrders',
    (layout) => {
      // Act
      const schema = buildSchema(ChecklistVersionType.Minimal);
      const sheet = XLSX_LAYOUT_PROCESSORS[layout].buildSheet({
        input: {
          schema,
          rows: buildRows(),
          texts: buildTexts(LANGUAGE_ORDERS),
          layout,
          labels: LABELS,
        },
        orderedScales: schema.scales,
        scaleStyleByColor: new Map<string, number>([['#388E3C', 0]]),
      });

      // Assert
      const [alpha, bravo, charlie] = titlePositions(JSON.stringify(sheet));
      expect(bravo).toBeGreaterThan(-1);
      expect(bravo).toBeLessThan(charlie);
      expect(charlie).toBeLessThan(alpha);
    },
  );

  // Cenário: linhas já em ordem alfabética, diferente do order das perguntas no schema.
  // Objetivo: CSV, PDF e XLSX preservam a ordem das linhas, sem reordenar pelo schema.
  it.each(['modern', 'classic'] as const)(
    'should preserve the row order of the questions in the %s exports',
    (layout) => {
      // Arrange
      const schema: ChecklistSchema = {
        ...buildSchema(ChecklistVersionType.Minimal),
        groups: [
          buildGroup({
            id: GROUP_ALPHA,
            order: 1,
            defaultDualRole: false,
            rolePairId: ChecklistRolePairType.General,
            items: [
              { id: 'item_zulu', type: ChecklistQuestionType.ScaleMatrix },
              { id: 'item_mike', type: ChecklistQuestionType.ScaleMatrix },
            ],
          }),
        ],
      };
      const rows = ['Mike practice', 'Zulu practice'].map((label, index) => ({
        ...buildRows()[0],
        itemId: index === 0 ? 'item_mike' : 'item_zulu',
        itemLabel: label,
      }));
      const texts: ResolvedPreviewTexts = {
        ...buildTexts(),
        items: {
          item_mike: { label: 'Mike practice' },
          item_zulu: { label: 'Zulu practice' },
        },
      };

      // Act
      const outputs = [
        buildCsvContentFromRows(rows, {
          schema,
          texts,
          layout,
          labels: LABELS,
        }),
        JSON.stringify(buildPdfDocumentDefinition(schema, rows, texts, layout).content),
        JSON.stringify(
          XLSX_LAYOUT_PROCESSORS[layout].buildSheet({
            input: { schema, rows, texts, layout, labels: LABELS },
            orderedScales: schema.scales,
            scaleStyleByColor: new Map<string, number>([['#388E3C', 0]]),
          }),
        ),
      ];

      // Assert
      for (const output of outputs) {
        expect(output.indexOf('Mike practice')).toBeGreaterThan(-1);
        expect(output.indexOf('Mike practice')).toBeLessThan(output.indexOf('Zulu practice'));
      }
    },
  );
});
