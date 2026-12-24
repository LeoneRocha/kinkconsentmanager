import { TestBed } from '@angular/core/testing';
import {
  ChecklistDraft,
  FlattenedChecklistRow,
  ItemResponseValue,
  ResolvedPreviewTexts,
} from '../../../core/models';
import { ChecklistOptOutType, ChecklistQuestionType } from '../../../core/models/enums';
import { buildGroup, buildSchema } from '../../../core/testing/checklist-schema.fixtures';
import { TEST_OPT_OUT_LABELS } from '../../../core/testing/opt-out-labels.fixtures';
import { buildCsvContentFromRows } from '../../../core/workers/csv-export.processor';
import { buildClassicPdfDocumentDefinition } from '../../../core/workers/pdf-classic-layout.builder';
import { formatNonScaleTextValue } from '../../../core/workers/xlsx/xlsx-workbook.types';
import { ChecklistFlattenService } from './checklist-flatten.service';
import { JsonDraftService } from './json-draft.service';

const SCHEMA = buildSchema({
  groups: [
    buildGroup({
      id: 'grp_one',
      items: [
        { id: 'item_single', type: ChecklistQuestionType.SingleChoice, options: ['opt_a'] },
        { id: 'item_multi', type: ChecklistQuestionType.MultipleChoice, options: ['opt_b'] },
        { id: 'item_text', type: ChecklistQuestionType.RestrictedText },
      ],
    }),
  ],
});

const TEXTS: ResolvedPreviewTexts = {
  title: 'Checklist',
  schemaVersionLabel: 'Schema',
  generatedAtLabel: 'Generated at',
  generatedAtValue: '2026-12-24',
  notAnsweredLabel: 'Not answered',
  otherLabel: 'Other',
  optOutLabels: TEST_OPT_OUT_LABELS,
  scales: {},
  roles: { general: { primary: 'General' } },
  groups: { grp_one: { title: 'Group' } },
  items: {
    item_single: { label: 'Single' },
    item_multi: { label: 'Multi' },
    item_text: { label: 'Text' },
  },
  options: { opt_a: 'A', opt_b: 'B' },
};

const ANSWERS: Readonly<Record<string, ItemResponseValue>> = {
  item_single: { optOut: ChecklistOptOutType.NotApplicable },
  item_multi: { optOut: ChecklistOptOutType.PreferNotToAnswer },
  item_text: { optOut: ChecklistOptOutType.NotApplicable },
};

describe('opt-out answers in exports', () => {
  let rows: readonly FlattenedChecklistRow[];

  beforeEach(() => {
    TestBed.configureTestingModule({});
    rows = TestBed.inject(ChecklistFlattenService).flatten(SCHEMA, ANSWERS, TEXTS);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: recusas (0 e 1) em escolha única, múltipla e texto.
  // Objetivo: a linha leva o rótulo da recusa, sem texto nem "Não respondido".
  it('should flatten the opt-out label for every non scale type', () => {
    // Act
    const labels = rows.map((row) => [row.primaryValueLabel, row.selectedOptionsLabels]);

    // Assert
    expect(labels).toEqual([
      ['Not applicable', ['Not applicable']],
      ["I'd rather not answer", ["I'd rather not answer"]],
      ['Not applicable', ['Not applicable']],
    ]);
    expect(rows.every((row) => row.customNote === '')).toBe(true);
  });

  // Cenário: linhas com recusa nos formatos CSV, XLSX e PDF Clássico.
  // Objetivo: o rótulo aparece uma vez por célula, sem mudança de layout.
  it('should show the label once in CSV, XLSX and classic PDF', () => {
    // Act
    const csv = buildCsvContentFromRows(rows, { schema: SCHEMA, texts: TEXTS, layout: 'classic' });
    const xlsx = rows.map((row) => formatNonScaleTextValue(row, TEXTS.notAnsweredLabel));
    const pdf = JSON.stringify(buildClassicPdfDocumentDefinition(SCHEMA, rows, TEXTS).content);

    // Assert
    expect(csv).toContain("Multi,I'd rather not answer");
    expect(xlsx).toEqual(['Not applicable', "I'd rather not answer", 'Not applicable']);
    expect(pdf).toContain('"Not applicable"');
    expect(pdf).not.toContain('Not applicable — Not applicable');
  });

  // Cenário: rascunho JSON exportado e reimportado, com valor bruto desconhecido numa resposta.
  // Objetivo: o 0 sobrevive à ida e volta e o bruto não sai no arquivo.
  it('should round trip the opt-out through the JSON draft', () => {
    // Arrange
    const service = TestBed.inject(JsonDraftService);
    const draft: ChecklistDraft = {
      schemaVersion: '3.1',
      exportedAt: '2026-12-24T10:00:00.000Z',
      language: 'en-US',
      answers: { ...ANSWERS, item_other: { rawOptOut: 9, customText: 'kept' } },
    };

    // Act
    const json = JSON.stringify(service['toPortableDraft'](draft));
    const result = service.parseAndValidateDraft(json, '3.1');

    // Assert
    expect(json).not.toContain('rawOptOut');
    expect(result.draft?.answers['item_single']).toEqual({
      optOut: ChecklistOptOutType.NotApplicable,
    });
  });
});
