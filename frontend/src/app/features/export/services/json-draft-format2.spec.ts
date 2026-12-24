import * as fs from 'node:fs';
import * as path from 'node:path';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import rawCatalog from '../../../../assets/schemas/checklist-v1.json';
import golden from '../../../core/models/__tests__/checklist-uid-golden.json';
import { ChecklistDraft, DraftAnswerEntry } from '../../../core/models';
import { ChecklistScaleLevelType, parseScaleLevel } from '../../../core/models/enums';
import { RawChecklistCatalog } from '../../../core/models/checklist-catalog.raw.model';
import { CHECKLIST_CATALOG_ADAPTERS } from '../../../core/repositories/catalog-adapters/catalog-adapter.contract';
import { ChecklistCatalogService, ChecklistStateService } from '../../../core/services';
import { FileDownloadService } from './file-download.service';
import { JsonDraftService } from './json-draft.service';

/**
 * Arquivo real exportado pelo app antes do formato 2 (51 respostas, schemaVersion 1.0.0).
 * Cópia (só formatação) de `examplejson/kink-consent-checklist-classic-2026-11-23.json`; o original permanece intacto.
 */
const REAL_DRAFT_PATH = path.resolve(
  __dirname,
  '__fixtures__/kink-consent-checklist-classic-2026-11-23.json',
);

const UID_BY_ID = golden as Record<string, string>;
const EXPECTED_ANSWER_COUNT = 51;

interface ExportedDraft {
  readonly formatVersion: number;
  readonly schemaVersion: string;
  readonly exportedAt: string;
  readonly language: string;
  readonly versionType?: number;
  readonly answers: Record<string, DraftAnswerEntry>;
}

describe('JsonDraftService format 3 and legacy compatibility', () => {
  let service: JsonDraftService;
  let state: ChecklistStateService;
  let downloadBlob: jest.Mock;

  const readRealDraft = (): string => fs.readFileSync(REAL_DRAFT_PATH, 'utf-8');

  const importValidDraft = (raw: string): ChecklistDraft => {
    const result = service.parseAndValidateDraft(raw, '2.0');
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    const draft = result.draft as ChecklistDraft;
    state.importDraft(draft);
    return draft;
  };

  const exportCurrentState = async (): Promise<ExportedDraft> => {
    const snapshot = state.exportDraftSnapshot('pt-BR');
    const outcome = service.exportDraft(snapshot, 'backup');
    expect(outcome.success).toBe(true);
    const [blob] = downloadBlob.mock.calls.at(-1) as [Blob, string];
    return JSON.parse(await blob.text()) as ExportedDraft;
  };

  beforeEach(() => {
    downloadBlob = jest.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: FileDownloadService, useValue: { downloadBlob, downloadDataUrl: jest.fn() } },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: {
            kind: 'static',
            load: () => of(rawCatalog as unknown as RawChecklistCatalog),
          },
          multi: true,
        },
      ],
    });

    service = TestBed.inject(JsonDraftService);
    state = TestBed.inject(ChecklistStateService);
    TestBed.inject(ChecklistCatalogService)
      .load()
      .subscribe((schema) => state.initializeSchema(schema));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should import the real legacy draft file with its 51 answers and all value kinds', () => {
    // Cenário: arquivo real exportado em 23/11/2026 (sem formatVersion, schemaVersion 1.0.0).
    // Objetivo: confirmar que as 51 respostas, opções, textos e escalas são importadas sem perda.
    const raw = readRealDraft();

    const draft = importValidDraft(raw);

    const answers = state.answers();
    expect(draft.schemaVersion).toBe('1.0.0');
    expect(draft.formatVersion).toBeUndefined();
    expect(Object.keys(draft.answers)).toHaveLength(EXPECTED_ANSWER_COUNT);
    expect(Object.keys(answers)).toHaveLength(EXPECTED_ANSWER_COUNT);
    expect(answers['item_sensory_massage']).toMatchObject({
      primaryScale: ChecklistScaleLevelType.Curious,
      secondaryScale: ChecklistScaleLevelType.SoftLimit,
    });
    expect(answers['item_safeword_system']).toMatchObject({
      selectedOptions: ['opt_sw_custom_word'],
    });
    expect(answers['item_aftercare_preferences']).toMatchObject({
      selectedOptions: ['opt_ac_blanket_warmth'],
    });
    expect(answers['item_bondage_materials']).toMatchObject({
      selectedOptions: ['opt_mat_jute_hemp'],
    });
    expect(answers['item_impact_tools']).toMatchObject({
      selectedOptions: ['opt_tool_riding_crop'],
    });
    expect(answers['item_medical_allergies']).toMatchObject({ customText: 'as' });
    expect(answers['item_psychological_triggers']).toMatchObject({ customText: 'AS' });
  });

  it('should accept a legacy draft declaring schemaVersion 1.1.0', () => {
    // Cenário: rascunho antigo declarado como 1.1.0, sem formatVersion.
    // Objetivo: confirmar que as versões 1.x seguem aceitas e a resposta é restaurada.
    const raw = JSON.stringify({
      schemaVersion: '1.1.0',
      exportedAt: '2026-12-01T10:00:00.000Z',
      language: 'en-US',
      answers: { item_safeword_system: { selectedOption: 'opt_sw_traffic_light' } },
    });

    importValidDraft(raw);

    expect(state.answers()['item_safeword_system']).toMatchObject({
      selectedOptions: ['opt_sw_traffic_light'],
    });
  });

  it('should export format 3 with numeric scales and UID pairs that match the golden file', async () => {
    // Cenário: estado carregado a partir do arquivo real (v1, strings) e exportado como rascunho JSON.
    // Objetivo: conferir formatVersion 3, schemaVersion, escalas numéricas, chave legada e os pares de UID contra o golden.
    importValidDraft(readRealDraft());

    const exported = await exportCurrentState();

    expect(exported.formatVersion).toBe(3);
    expect(exported.schemaVersion).toBe('3.1');
    expect(exported.versionType).toBe(0);
    expect(Object.keys(exported.answers)).toHaveLength(EXPECTED_ANSWER_COUNT);
    for (const [key, entry] of Object.entries(exported.answers)) {
      expect(entry.legacyId).toBe(key);
      expect(entry.questionUid).toBe(UID_BY_ID[key]);
    }

    const safeword = exported.answers['item_safeword_system'];
    expect(safeword.selectedOptions).toEqual(['opt_sw_custom_word']);
    expect(safeword.selectedOptionUids).toEqual([UID_BY_ID['opt_sw_custom_word']]);

    const aftercare = exported.answers['item_aftercare_preferences'];
    expect(aftercare.selectedOptions).toEqual(['opt_ac_blanket_warmth']);
    expect(aftercare.selectedOptionUids).toEqual([UID_BY_ID['opt_ac_blanket_warmth']]);

    expect(exported.answers['item_medical_allergies'].customText).toBe('as');
    expect(exported.answers['item_sensory_massage'].selectedOptionUid).toBeUndefined();
    expect(exported.answers['item_sensory_massage']).toMatchObject({
      primaryScale: 3,
      secondaryScale: 2,
    });
  });

  it('should import the real v1 file and export v3 without losing any answer or scale', async () => {
    // Cenário: arquivo real v1 (strings) importado e exportado em v3, e o v3 reimportado.
    // Objetivo: nenhuma resposta se perde: as 51 chaves, todas as escalas (como número) e o estado final batem com o original.
    const original = JSON.parse(readRealDraft()) as {
      answers: Record<string, { primaryScale?: string; secondaryScale?: string }>;
    };
    importValidDraft(readRealDraft());
    const before = state.answers();

    const exported = await exportCurrentState();

    expect(exported.formatVersion).toBe(3);
    expect(Object.keys(exported.answers).sort()).toEqual(Object.keys(original.answers).sort());
    for (const [key, entry] of Object.entries(original.answers)) {
      const scaleFields = ['primaryScale', 'secondaryScale'] as const;
      for (const field of scaleFields) {
        const legacy = entry[field];
        if (legacy !== undefined) {
          expect(exported.answers[key][field]).toBe(parseScaleLevel(legacy));
          expect(typeof exported.answers[key][field]).toBe('number');
        }
      }
    }

    state.resetAllAnswers();
    importValidDraft(JSON.stringify(exported));
    expect(state.answers()).toEqual(before);
  });

  it('should round-trip: export, import and get the same internal state', async () => {
    // Cenário: estado do arquivo real exportado no formato 2 e importado de volta.
    // Objetivo: o estado interno, chaveado pelo ID legado, deve ser idêntico ao original.
    importValidDraft(readRealDraft());
    const before = state.answers();
    const exported = await exportCurrentState();
    state.resetAllAnswers();
    expect(state.answers()).toEqual({});

    importValidDraft(JSON.stringify(exported));

    expect(state.answers()).toEqual(before);
  });

  it('should let the UID prevail when it diverges from the legacy ID in a format 2 draft', () => {
    // Cenário: entrada cuja chave/legacyId aponta para uma pergunta e o questionUid e o optionUid para outra.
    // Objetivo: o UID vence e a resposta é gravada sob o ID legado da pergunta do UID.
    const raw = JSON.stringify({
      formatVersion: 2,
      schemaVersion: '2.0',
      exportedAt: '2026-12-13T10:00:00.000Z',
      language: 'pt-BR',
      answers: {
        item_safeword_system: {
          questionUid: UID_BY_ID['item_aftercare_preferences'],
          legacyId: 'item_safeword_system',
          selectedOptions: ['opt_ac_blanket_warmth'],
          selectedOptionUids: [UID_BY_ID['opt_ac_cuddling']],
        },
        item_impact_tools: {
          questionUid: UID_BY_ID['item_safeword_system'],
          selectedOption: 'opt_sw_traffic_light',
          selectedOptionUid: UID_BY_ID['opt_sw_nonverbal'],
        },
      },
    });

    importValidDraft(raw);

    const answers = state.answers();
    expect(answers['item_safeword_system']).toMatchObject({
      selectedOptions: ['opt_sw_nonverbal'],
    });
    expect(answers['item_aftercare_preferences']).toMatchObject({
      selectedOptions: ['opt_ac_cuddling'],
    });
    expect(answers['item_impact_tools']).toBeUndefined();
  });

  it('should export unresolved keys with legacy data only and never invent UIDs', async () => {
    // Cenário: resposta de uma chave que o catálogo desconhece, ao lado de uma opção __other__.
    // Objetivo: exportar só os dados legados da chave desconhecida e deixar nulo o UID de __other__.
    const draft: ChecklistDraft = {
      schemaVersion: '2.0',
      exportedAt: '2026-12-13T10:00:00.000Z',
      language: 'pt-BR',
      answers: {
        item_unknown_key: { selectedOption: 'opt_whatever' },
        item_aftercare_preferences: {
          selectedOptions: ['opt_ac_cuddling', '__other__'],
          otherText: 'Tea',
        },
      },
    };

    service.exportDraft(draft, 'x');

    const [blob] = downloadBlob.mock.calls[0] as [Blob, string];
    const exported = JSON.parse(await blob.text()) as ExportedDraft;
    expect(exported.answers['item_unknown_key']).toEqual({ selectedOption: 'opt_whatever' });
    expect(exported.answers['item_aftercare_preferences'].selectedOptionUids).toEqual([
      UID_BY_ID['opt_ac_cuddling'],
      null,
    ]);
    expect(exported.answers['item_aftercare_preferences'].otherText).toBe('Tea');
  });

  it.each(['4.0', '0.9.0'])('should reject unsupported major schemaVersion %s', (schemaVersion) => {
    // Cenário: rascunho com major fora da lista suportada (1.x e 2.x).
    // Objetivo: rejeitar com erro "incompatible" sem importar nada.
    const raw = JSON.stringify({
      schemaVersion,
      exportedAt: '2026-12-13T10:00:00.000Z',
      answers: {},
    });

    const result = service.parseAndValidateDraft(raw, '2.0');

    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.toLowerCase().includes('incompatible'))).toBe(true);
  });

  it('should reject an unsupported formatVersion', () => {
    // Cenário: rascunho com formatVersion 4, ainda desconhecido.
    // Objetivo: rejeitar com erro "incompatible".
    const raw = JSON.stringify({
      formatVersion: 4,
      schemaVersion: '2.0',
      exportedAt: '2026-12-13T10:00:00.000Z',
      answers: {},
    });

    const result = service.parseAndValidateDraft(raw, '2.0');

    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.toLowerCase().includes('incompatible'))).toBe(true);
  });
});
