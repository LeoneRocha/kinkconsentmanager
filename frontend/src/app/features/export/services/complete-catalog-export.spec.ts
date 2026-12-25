import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import rawComplete from '../../../../assets/schemas/checklist-v1-complete.json';
import {
  ChecklistDraft,
  ChecklistSchema,
  ExportSummaryLayout,
  ResolvedPreviewTexts,
} from '../../../core/models';
import { RawChecklistCatalog } from '../../../core/models/checklist-catalog.raw.model';
import { ChecklistVersionType } from '../../../core/models/enums';
import { CHECKLIST_CATALOG_ADAPTERS } from '../../../core/repositories/catalog-adapters/catalog-adapter.contract';
import { ChecklistCatalogService } from '../../../core/services/checklist-catalog.service';
import { buildCsvContentFromRows } from '../../../core/workers/csv-export.processor';
import { buildPdfDocumentDefinition } from '../../../core/workers/pdf-document.builder';
import { buildStyledXlsxWorkbook } from '../../../core/workers/xlsx-export.processor';
import { escapeXml } from '../../../core/workers/xlsx/xlsx-workbook.types';
import {
  buildCompleteAnswers,
  buildCompleteTexts,
  COMPLETE_OTHER_TEXT,
  COMPLETE_QUESTION_COUNT,
  expectedGroupIdsForLanguage,
  expectedItemIdsForLanguage,
  flattenSchemaItems,
  loadCompleteSchema,
} from '../../../core/testing/complete-catalog.fixtures';
import { SUPPORTED_I18N_LOCALES } from '../../../core/testing/i18n-bundles.fixtures';
import { ChecklistFlattenService } from './checklist-flatten.service';
import { FileDownloadService } from './file-download.service';
import { JsonDraftService } from './json-draft.service';

/** Limite folgado (ms) da montagem de todos os formatos com todas as perguntas; só pega regressões grosseiras. */
const EXPORT_BUDGET_MS = 20000;
/** Timeout do Jest maior que o orçamento, para que o `expect` do orçamento dispare antes do corte do teste. */
const TEST_TIMEOUT_MS = 40000;
/** Perguntas de múltipla escolha de atração (aceitam "outro"). */
const ATTRACTION_MULTIPLE_CHOICE_IDS = [
  'item_attraction_body_types',
  'item_attraction_body_features',
  'item_attraction_hair',
];
const LAYOUTS: readonly ExportSummaryLayout[] = ['modern', 'classic'];

describe('Export with the whole Complete catalog (RC-43)', () => {
  let schema: ChecklistSchema;
  let flatten: ChecklistFlattenService;
  let downloadBlob: jest.Mock;

  beforeEach(() => {
    downloadBlob = jest.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: FileDownloadService, useValue: { downloadBlob, downloadDataUrl: jest.fn() } },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: {
            kind: 'static',
            load: () => of(rawComplete as unknown as RawChecklistCatalog),
          },
          multi: true,
        },
      ],
    });
    schema = loadCompleteSchema();
    flatten = TestBed.inject(ChecklistFlattenService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** Textos com o nome da edição, como a página de exportação os monta. */
  function textsFor(lang: string): ResolvedPreviewTexts {
    return { ...buildCompleteTexts(lang), editionLabel: 'Complete Edition' };
  }

  // Cenário: Completa inteira respondida, achatada com os textos reais de cada idioma.
  // Objetivo: uma linha por pergunta: uma por pergunta, com os grupos na ordem do orderLanguage e sem rótulo vazio.
  it.each(SUPPORTED_I18N_LOCALES)(
    'should flatten every question in the language order in %s',
    (lang) => {
      // Arrange
      const texts = textsFor(lang);
      const groupIds = expectedGroupIdsForLanguage(schema, texts);

      // Act
      const rows = flatten.flatten(schema, buildCompleteAnswers(schema), texts);

      // Assert
      const orderedRowGroups = [...new Set(rows.map((row) => row.groupId))];
      expect(rows).toHaveLength(COMPLETE_QUESTION_COUNT);
      expect(new Set(rows.map((row) => row.itemId)).size).toBe(COMPLETE_QUESTION_COUNT);
      expect(orderedRowGroups).toEqual(groupIds);
      expect(rows.map((row) => row.itemId)).toEqual(expectedItemIdsForLanguage(schema, texts));
      expect(
        rows.every((row) => row.itemLabel.trim().length > 0 && row.itemLabel !== row.itemId),
      ).toBe(true);
      expect(
        rows.find((row) => row.itemId === 'item_bondage_duration')?.selectedOptionsLabels,
      ).toHaveLength(1);
      const attractionRows = rows.filter((row) =>
        ATTRACTION_MULTIPLE_CHOICE_IDS.includes(row.itemId),
      );
      expect(attractionRows).toHaveLength(ATTRACTION_MULTIPLE_CHOICE_IDS.length);
      for (const row of attractionRows) {
        expect(row.selectedOptionsLabels).toContain(texts.otherLabel);
        expect(row.customNote).toBe(COMPLETE_OTHER_TEXT);
      }
    },
    TEST_TIMEOUT_MS,
  );

  // Cenário: perguntas que eram de escala e viraram escolha única, respondidas com opções diferentes.
  // Objetivo: a exportação leva o texto da opção no idioma e nenhum rótulo de escala.
  it.each(SUPPORTED_I18N_LOCALES)(
    'should export the converted choices with the label in %s',
    (lang) => {
      // Act
      const ids = ['item_photos_videos', 'item_visible_marks', 'item_real_names'];
      const items = new Map(flattenSchemaItems(schema).map((item) => [item.id, item]));
      // Uma opção diferente por pergunta: a primeira, a segunda e a terceira.
      const answers = Object.fromEntries(
        ids.map((id, index) => [id, { selectedOption: items.get(id)!.options![index].id }]),
      );

      const texts = textsFor(lang);

      const rows = flatten.flatten(schema, answers, texts);

      // Assert
      const byId = new Map(rows.map((row) => [row.itemId, row]));
      const labels = ids.map((id) => texts.options[answers[id].selectedOption]);
      expect(labels.every((label) => !!label)).toBe(true);
      expect(ids.map((id) => byId.get(id)?.selectedOptionsLabels)).toEqual(
        labels.map((label) => [label]),
      );
      for (const id of ids) {
        expect(byId.get(id)?.primaryColor).toBeUndefined();
      }
    },
  );

  // Cenário: Completa inteira exportada em CSV, XLSX (os dois layouts), PDF (os dois layouts) e rascunho JSON, em pt-BR.
  // Objetivo: nenhum formato perde pergunta (todo rótulo aparece no conteúdo gerado) e a montagem fica dentro do orçamento de tempo.
  it(
    'should keep every question in the CSV, XLSX, PDF and JSON exports within the time budget',
    async () => {
      // Arrange
      const texts = textsFor('pt-BR');
      const answers = buildCompleteAnswers(schema);
      const labels = [
        ...new Set(
          schema.groups.flatMap((g) => g.items.map((i) => texts.items[i.id]?.label ?? '')),
        ),
      ];
      const catalog = TestBed.inject(ChecklistCatalogService);
      await catalog.ensureEditionActive(ChecklistVersionType.Complete);
      const jsonDraft = TestBed.inject(JsonDraftService);
      const draft: ChecklistDraft = {
        schemaVersion: schema.schemaVersion,
        exportedAt: '2026-12-23T10:00:00.000Z',
        language: 'pt-BR',
        versionType: ChecklistVersionType.Complete,
        answers,
      };
      const measurements: Record<string, number> = {};
      const measure = <T>(name: string, run: () => T): T => {
        const started = performance.now();
        const result = run();
        measurements[name] = Math.round(performance.now() - started);
        return result;
      };
      const rows = measure('flatten', () => flatten.flatten(schema, answers, texts));
      const xlsxLabels = {
        itemHeader: 'Item',
        valueHeader: 'Value',
        legendTitle: 'Legend',
        layoutLabel: 'Layout',
      };
      const decoder = new TextDecoder('utf-8');

      // Act
      const csv = measure('csv', () => buildCsvContentFromRows(rows, { schema, texts }));
      const xlsx = LAYOUTS.map((layout) =>
        measure(`xlsx-${layout}`, () =>
          decoder.decode(
            buildStyledXlsxWorkbook({ schema, rows, texts, layout, labels: xlsxLabels }),
          ),
        ),
      );
      const pdf = LAYOUTS.map((layout) =>
        measure(`pdf-${layout}`, () =>
          JSON.stringify(buildPdfDocumentDefinition(schema, rows, texts, layout)),
        ),
      );
      const jsonResult = measure('json', () => jsonDraft.exportDraft(draft, 'complete'));
      const [blob] = downloadBlob.mock.calls[0] as [Blob, string];
      const exported = JSON.parse(await blob.text()) as ChecklistDraft;

      // Assert
      const missing = (haystack: string, escape: (value: string) => string): string[] =>
        labels.filter((label) => !haystack.includes(escape(label)));
      expect(missing(csv, (v) => v.replaceAll('"', '""'))).toEqual([]);
      xlsx.forEach((content) => expect(missing(content, escapeXml)).toEqual([]));
      pdf.forEach((content) =>
        expect(missing(content, (v) => JSON.stringify(v).slice(1, -1))).toEqual([]),
      );
      expect(jsonResult.success).toBe(true);
      expect(exported.versionType).toBe(ChecklistVersionType.Complete);
      expect(Object.keys(exported.answers)).toHaveLength(COMPLETE_QUESTION_COUNT);
      expect(exported.answers['item_bondage_duration']?.selectedOption).toBe('opt_bd_up_to_1h');
      const parsed = jsonDraft.parseAndValidateDraft(
        JSON.stringify(exported),
        schema.schemaVersion,
      );
      expect(parsed.valid).toBe(true);
      expect(Object.keys(parsed.draft?.answers ?? {})).toHaveLength(COMPLETE_QUESTION_COUNT);
      expect(Object.values(measurements).reduce((sum, ms) => sum + ms, 0)).toBeLessThan(
        EXPORT_BUDGET_MS,
      );
    },
    TEST_TIMEOUT_MS,
  );
});
