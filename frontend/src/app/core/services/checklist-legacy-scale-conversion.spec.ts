import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import rawComplete from '../../../assets/schemas/checklist-v1-complete.json';
import { ChecklistDraft, ItemResponseValue } from '../models';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import {
  ChecklistOptOutType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { flattenSchemaItems, loadCompleteSchema } from '../testing/complete-catalog.fixtures';
import { LEGACY_SCALE_CHOICE_MAP } from '../utils/checklist-answer-sanitizer';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistStateService } from './checklist-state.service';

const SCHEMA = loadCompleteSchema();
const ITEMS = new Map(flattenSchemaItems(SCHEMA).map((item) => [item.id, item]));
const PHOTOS = ITEMS.get('item_photos_videos')!;
const MARKS = ITEMS.get('item_visible_marks')!;
const NAMES = ITEMS.get('item_real_names')!;

/** Respostas antigas em escala: Limite Rígido, Curiosidade e Favorito. */
const LEGACY_ANSWERS = {
  item_photos_videos: { primaryScale: ChecklistScaleLevelType.HardLimit },
  item_visible_marks: { primaryScale: ChecklistScaleLevelType.Curious },
  item_real_names: { primaryScale: ChecklistScaleLevelType.Favorite },
};

/** Opção para a qual o mapa único leva a escala antiga da pergunta. */
function targetOf(itemId: string, scale: ChecklistScaleLevelType): string | undefined {
  return LEGACY_SCALE_CHOICE_MAP.get(itemId)?.[scale] as string | undefined;
}

function optionUid(itemId: string, id: string | undefined): string | undefined {
  return ITEMS.get(itemId)?.options?.find((option) => option.id === id)?.optionUid;
}

const PHOTOS_TARGET = targetOf(PHOTOS.id, ChecklistScaleLevelType.HardLimit);
const MARKS_TARGET = targetOf(MARKS.id, ChecklistScaleLevelType.Curious);

/** Confere o resultado comum a todos os caminhos de leitura das respostas de `LEGACY_ANSWERS`. */
function expectConverted(answers: Readonly<Record<string, ItemResponseValue>>): void {
  expect(answers['item_photos_videos']).toMatchObject({
    selectedOption: PHOTOS_TARGET,
    selectedOptionUid: optionUid(PHOTOS.id, PHOTOS_TARGET),
  });
  expect(answers['item_visible_marks']).toMatchObject({ selectedOption: MARKS_TARGET });
  expect(answers['item_real_names']?.selectedOption).toBeUndefined();
  for (const answer of Object.values(answers)) {
    expect(answer.primaryScale).toBeUndefined();
    expect(answer.secondaryScale).toBeUndefined();
  }
}

describe('Legacy scale answers of the yes/no/maybe questions', () => {
  let payload: ChecklistAnswersPayloadService;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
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
    const catalog = TestBed.inject(ChecklistCatalogService);
    await firstValueFrom(
      catalog.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Complete,
      }),
    );
    catalog.activate(ChecklistVersionType.Complete);
    payload = TestBed.inject(ChecklistAnswersPayloadService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  // Cenário: payloads v1 (mapa plano, strings), v2 (strings) e v3 (números) com escalas antigas.
  // Objetivo: os três são convertidos na leitura.
  it.each([
    [
      'v1',
      {
        item_photos_videos: { primaryScale: 'hard_limit' },
        item_visible_marks: { primaryScale: 'curious' },
        item_real_names: { primaryScale: 'favorite' },
      },
    ],
    [
      'v2',
      {
        formatVersion: 2,
        answers: {
          [PHOTOS.questionUid]: { primaryScale: 'hard_limit' },
          [MARKS.questionUid]: { primaryScale: 'soft_limit' },
          [NAMES.questionUid]: { primaryScale: 'not_applicable' },
        },
      },
    ],
    [
      'v3',
      {
        formatVersion: 3,
        answers: {
          [PHOTOS.questionUid]: { primaryScale: 1 },
          [MARKS.questionUid]: { primaryScale: 2, secondaryScale: 5 },
          [NAMES.questionUid]: { primaryScale: 0 },
        },
      },
    ],
  ])('should convert a %s payload while parsing', (_format, body) => {
    // Act
    const answers = payload.parse(JSON.stringify(body));

    // Assert
    expectConverted(answers);
  });

  // Cenário: "Não se aplica" (0) da escala antiga numa pergunta convertida.
  // Objetivo: vira a recusa de mesmo nome (0), sem opção, e segue para o PUT.
  it('should convert the legacy not applicable scale into the opt-out', () => {
    // Arrange
    const body = { formatVersion: 3, answers: { [NAMES.questionUid]: { primaryScale: 0 } } };

    // Act
    const answers = payload.parse(JSON.stringify(body));
    const sent = JSON.parse(payload.serialize(answers));

    // Assert
    expect(answers[NAMES.id]?.optOut).toBe(ChecklistOptOutType.NotApplicable);
    expect(sent.answers[NAMES.questionUid]).toEqual({
      questionUid: NAMES.questionUid,
      legacyId: NAMES.id,
      optOut: ChecklistOptOutType.NotApplicable,
    });
  });

  // Cenário: link compartilhado, lido pelo catálogo do compartilhamento.
  // Objetivo: a mesma conversão vale em parseForSchema.
  it('should convert the answers of a shared link', () => {
    const answers = payload.parseForSchema(
      JSON.stringify({ formatVersion: 3, answers: LEGACY_ANSWERS }),
      SCHEMA,
    );

    expectConverted(answers);
  });

  // Cenário: respostas convertidas sendo gravadas de volta.
  // Objetivo: o PUT leva só a opção, sem escala, e a pergunta descartada não vai.
  it('should serialize the converted answers without scales', () => {
    const body = JSON.parse(payload.serialize(payload.parse(JSON.stringify(LEGACY_ANSWERS))));

    expect(Object.keys(body.answers)).toEqual([PHOTOS.questionUid, MARKS.questionUid]);
    expect(body.answers[PHOTOS.questionUid]).toEqual({
      questionUid: PHOTOS.questionUid,
      legacyId: PHOTOS.id,
      selectedOption: PHOTOS_TARGET,
      selectedOptionUid: optionUid(PHOTOS.id, PHOTOS_TARGET),
    });
  });

  // Cenário: importação de um rascunho JSON antigo da Completa.
  // Objetivo: as respostas são convertidas e a descartada não entra no estado.
  it('should convert the answers of an imported JSON draft', () => {
    // Arrange
    const state = TestBed.inject(ChecklistStateService);
    const draft: ChecklistDraft = {
      formatVersion: 3,
      schemaVersion: '3.1',
      exportedAt: '2026-12-23T10:00:00.000Z',
      language: 'pt-BR',
      versionType: ChecklistVersionType.Complete,
      answers: LEGACY_ANSWERS,
    };

    // Act
    state.importDraft(draft);

    // Assert
    expect(Object.keys(state.answers())).toEqual(['item_photos_videos', 'item_visible_marks']);
    expectConverted(state.answers());
  });

  // Cenário: autosave local antigo restaurado.
  // Objetivo: converte pelo mesmo caminho e descarta a entrada sem resposta.
  it('should convert the answers of a restored autosave snapshot', () => {
    const state = TestBed.inject(ChecklistStateService);

    state.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Complete,
      formatVersion: 3,
      answers: LEGACY_ANSWERS,
    });

    expect(Object.keys(state.answers())).toEqual(['item_photos_videos', 'item_visible_marks']);
    expectConverted(state.answers());
  });
});
