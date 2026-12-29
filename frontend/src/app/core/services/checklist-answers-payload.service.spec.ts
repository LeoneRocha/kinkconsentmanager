import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import rawComplete from '../../../assets/schemas/checklist-v1-complete.json';
import { ItemResponseValue } from '../models';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import {
  buildEditionCatalogAdapter,
  buildGroup,
  buildSchema,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  EDITION_SHARED_ITEM_ID,
  fixtureUid,
} from '../testing/checklist-schema.fixtures';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistStateService } from './checklist-state.service';
import {
  ChecklistItemOriginType,
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';
import { MERGED_QUESTIONS } from '../utils/merged-questions';

const CATALOG = buildSchema({
  groups: [
    buildGroup({
      id: 'g1',
      items: [
        { id: 'q_scale', type: ChecklistQuestionType.ScaleMatrix },
        {
          id: 'q_single',
          type: ChecklistQuestionType.SingleChoice,
          options: ['opt_a', 'opt_b'],
          allowOtherOption: true,
        },
        {
          id: 'q_multi',
          type: ChecklistQuestionType.MultipleChoice,
          options: ['opt_c', 'opt_d'],
          allowOtherOption: true,
        },
      ],
    }),
  ],
});

const UID_SCALE = fixtureUid('question', 'q_scale');
const UID_SINGLE = fixtureUid('question', 'q_single');
const UID_MULTI = fixtureUid('question', 'q_multi');
const OPT_A = fixtureUid('option', 'opt_a');
const OPT_C = fixtureUid('option', 'opt_c');
const OPT_D = fixtureUid('option', 'opt_d');

function wrapV2(answers: Record<string, unknown>): string {
  return JSON.stringify({ formatVersion: 2, answers });
}

describe('ChecklistAnswersPayloadService', () => {
  let service: ChecklistAnswersPayloadService;

  function loadCatalog(): void {
    TestBed.inject(ChecklistCatalogService).load({ version: '2.0', source: 'static' }).subscribe();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: { kind: 'static', load: () => of(CATALOG) },
          multi: true,
        },
      ],
    });
    loadCatalog();
    service = TestBed.inject(ChecklistAnswersPayloadService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should send, read and compare the opt-out, including the value 0', () => {
    // Cenário: recusa 0 numa escolha única e 1 numa múltipla que ainda traz opção.
    // Objetivo: ida e volta sem conteúdo, e a comparação distingue os dois valores.
    // Arrange
    const answers = {
      q_single: { optOut: ChecklistOptOutType.NotApplicable },
      q_multi: { optOut: ChecklistOptOutType.PreferNotToAnswer, selectedOptions: ['opt_c'] },
    };

    // Act
    const json = service.serialize(answers);
    const parsed = service.parse(json);

    // Assert
    expect(JSON.parse(json).answers[UID_SINGLE]).toEqual({
      questionUid: UID_SINGLE,
      legacyId: 'q_single',
      optOut: 0,
    });
    expect(JSON.parse(json).answers[UID_MULTI]).not.toHaveProperty('selectedOptions');
    expect(parsed['q_single']?.optOut).toBe(ChecklistOptOutType.NotApplicable);
    expect(service.canonicalize(parsed)).toEqual({
      q_multi: { optOut: 1 },
      q_single: { optOut: 0 },
    });
  });

  it('should not send the opt-out of a scale question', () => {
    // Cenário: recusa gravada à mão numa pergunta de escala (a API a recusaria).
    // Objetivo: a entrada não vai no PUT.
    // Arrange
    const answers = { q_scale: { optOut: ChecklistOptOutType.NotApplicable } };

    // Act
    const json = service.serialize(answers);

    // Assert
    expect(JSON.parse(json).answers).toEqual({});
  });

  it('should parse a v1 payload keyed by legacy id', () => {
    // Cenário: mapa plano legado, sem UIDs.
    // Objetivo: resposta mantida, chaveada pelo ID legado e com o par de UIDs preenchido.
    const result = service.parse(
      '{"q_scale":{"primaryScale":"enjoy"},"q_single":{"selectedOption":"opt_a"}}',
    );

    expect(Object.keys(result)).toEqual(['q_scale', 'q_single']);
    expect(result['q_scale']).toMatchObject({
      primaryScale: ChecklistScaleLevelType.Enjoy,
      questionUid: UID_SCALE,
    });
    expect(result['q_single']).toMatchObject({ selectedOption: 'opt_a', selectedOptionUid: OPT_A });
  });

  it('should parse a v2 payload keyed by question UID', () => {
    // Cenário: payload v2 chaveado por UID, com opção e múltipla escolha.
    // Objetivo: o resultado vem chaveado pelo ID legado, com as opções legadas resolvidas.
    const raw = wrapV2({
      [UID_SINGLE]: { questionUid: UID_SINGLE, selectedOptionUid: OPT_A },
      [UID_MULTI]: { questionUid: UID_MULTI, selectedOptionUids: [OPT_C, OPT_D] },
    });

    const result = service.parse(raw);

    expect(result['q_single']).toMatchObject({ selectedOption: 'opt_a', legacyId: 'q_single' });
    expect(result['q_multi']).toMatchObject({
      selectedOptions: ['opt_c', 'opt_d'],
      selectedOptionUids: [OPT_C, OPT_D],
    });
  });

  it('should parse a v2 payload keyed by legacy id', () => {
    // Cenário: payload v2 cujo mapa usa o ID legado como chave.
    // Objetivo: a resposta é lida da mesma forma.
    const result = service.parse(
      wrapV2({ q_scale: { primaryScale: ChecklistScaleLevelType.Curious } }),
    );

    expect(result['q_scale']).toMatchObject({
      primaryScale: ChecklistScaleLevelType.Curious,
      questionUid: UID_SCALE,
    });
  });

  it.each([null, undefined, '', '{', '[]', '"text"', '{}'])(
    'should return an empty map for %p',
    (raw) => {
      // Cenário: JSON ausente, inválido, fora de forma ou vazio.
      // Objetivo: devolver {} sem lançar erro.
      expect(service.parse(raw)).toEqual({});
    },
  );

  it.each([
    [null, false],
    ['', false],
    ['{}', false],
    ['{"formatVersion":3,"answers":{}}', false],
    ['{"formatVersion":3,"answers":{"uid":{"legacyId":"q_scale","reviewStatus":1}}}', false],
    [
      '{"formatVersion":2,"answers":{"uid":{"primaryScale":"x","reviewStatus":"prefilled"}}}',
      false,
    ],
    ['{', true],
    ['[]', true],
    ['{"item_unknown":{"primaryScale":"favorite"}}', true],
    ['{"formatVersion":3,"answers":{"uid":{"selectedOptionUid":"option"}}}', true],
    ['{"formatVersion":3,"answers":{"uid":{"optOut":0}}}', true],
  ])('should tell whether %p stores user answers', (raw, expected) => {
    // Cenário: JSON armazenado nos formatos v1, v2 e v3, vazio, só pré-preenchido ou ilegível.
    // Objetivo: só respostas da pessoa (ou conteúdo que não dá para ler) contam.
    expect(service.hasStoredUserAnswers(raw)).toBe(expected);
  });

  it('should let the UID prevail when UID and legacy id diverge', () => {
    // Cenário: questionUid aponta para q_single e legacyId para q_scale.
    // Objetivo: a resposta vai para q_single.
    const result = service.parse(
      wrapV2({
        [UID_SINGLE]: {
          questionUid: UID_SINGLE,
          legacyId: 'q_scale',
          primaryScale: ChecklistScaleLevelType.Enjoy,
        },
      }),
    );

    expect(Object.keys(result)).toEqual(['q_single']);
    expect(result['q_single'].legacyId).toBe('q_single');
  });

  it.each([
    ['null', null],
    ['string', '__other__'],
  ])('should read __other__ in selectedOptionUids as %s', (_label, otherUid) => {
    // Cenário: o UID de __other__ chega como null ou como a string "__other__".
    // Objetivo: as duas formas resultam na mesma resposta, com UID null no estado.
    const result = service.parse(
      wrapV2({
        [UID_MULTI]: {
          selectedOptions: ['opt_c', '__other__'],
          selectedOptionUids: [OPT_C, otherUid],
        },
      }),
    );

    expect(result['q_multi'].selectedOptions).toEqual(['opt_c', '__other__']);
    expect(result['q_multi'].selectedOptionUids).toEqual([OPT_C, null]);
  });

  it('should normalize other to __other__ and filter empty options', () => {
    // Cenário: alias 'other' e opções vazias.
    // Objetivo: '__other__' canônico e nenhum '' no resultado.
    const result = service.parse(
      JSON.stringify({
        q_single: { selectedOption: 'other' },
        q_multi: { selectedOptions: ['', 'other', 'opt_c'] },
      }),
    );

    expect(result['q_single'].selectedOption).toBe('__other__');
    expect(result['q_multi'].selectedOptions).toEqual(['__other__', 'opt_c']);
  });

  it('should discard unknown keys when the catalog is loaded', () => {
    // Cenário: chaves que não existem no catálogo, por UID e por ID legado.
    // Objetivo: são descartadas.
    const result = service.parse(
      JSON.stringify({
        unknown_item: { primaryScale: ChecklistScaleLevelType.Enjoy },
        question_unknown: { primaryScale: ChecklistScaleLevelType.Enjoy },
      }),
    );

    expect(result).toEqual({});
  });

  it('should keep legacy-keyed entries when the catalog is not loaded', () => {
    // Cenário: catálogo ainda não carregado.
    // Objetivo: entradas por ID legado passam, mas as chaveadas por UID são descartadas.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const bare = TestBed.inject(ChecklistAnswersPayloadService);

    const result = bare.parse(
      JSON.stringify({
        any_item: { primaryScale: ChecklistScaleLevelType.Enjoy },
        [UID_SCALE]: { primaryScale: ChecklistScaleLevelType.Enjoy },
      }),
    );

    expect(result).toEqual({ any_item: { primaryScale: ChecklistScaleLevelType.Enjoy } });
  });

  it('should serialize to v3 keyed by question UID in catalog order with __other__ as a string', () => {
    // Cenário: estado interno com escala, escolha única e múltipla com __other__, fora da ordem do catálogo.
    // Objetivo: payload v3 numérico por UID, na ordem do catálogo, sem inventar UID.
    const answers: Record<string, ItemResponseValue> = {
      q_multi: { selectedOptions: ['opt_c', '__other__'], otherText: 'x' },
      q_scale: { primaryScale: ChecklistScaleLevelType.Enjoy },
      unknown_item: { primaryScale: ChecklistScaleLevelType.Enjoy },
    };

    const payload = JSON.parse(service.serialize(answers)) as {
      formatVersion: number;
      answers: Record<string, ItemResponseValue>;
    };

    expect(payload.formatVersion).toBe(3);
    expect(Object.keys(payload.answers)).toEqual([UID_SCALE, UID_MULTI]);
    expect(payload.answers[UID_SCALE]).toEqual({
      questionUid: UID_SCALE,
      legacyId: 'q_scale',
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    expect(payload.answers[UID_MULTI]).toEqual({
      questionUid: UID_MULTI,
      legacyId: 'q_multi',
      selectedOptions: ['opt_c', '__other__'],
      selectedOptionUids: [OPT_C, '__other__'],
      otherText: 'x',
    });
  });

  it('should round-trip serialize and parse to the same state', () => {
    // Cenário: estado interno serializado e lido de volta.
    // Objetivo: mesma resposta (forma canônica) e leitura idempotente.
    const answers: Record<string, ItemResponseValue> = {
      q_scale: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Curious,
        origin: ChecklistItemOriginType.Base,
        reviewStatus: ChecklistReviewStatusType.Reviewed,
      },
      q_single: { selectedOption: '__other__', otherText: 'custom' },
      q_multi: { selectedOptions: ['opt_d', '__other__'] },
    };

    const parsed = service.parse(service.serialize(answers));

    expect(service.canonicalize(parsed)).toEqual(service.canonicalize(answers));
    expect(service.parse(service.serialize(parsed))).toEqual(parsed);
  });

  it('should canonicalize with stable key order and without derived UID fields', () => {
    // Cenário: o mesmo conteúdo em ordens diferentes, com e sem UIDs derivados.
    // Objetivo: a forma canônica é idêntica nos dois casos.
    const withUids: Record<string, ItemResponseValue> = {
      q_single: {
        selectedOptionUid: OPT_A,
        selectedOption: 'opt_a',
        questionUid: UID_SINGLE,
        legacyId: 'q_single',
      },
      q_scale: {
        secondaryScale: ChecklistScaleLevelType.Curious,
        primaryScale: ChecklistScaleLevelType.Enjoy,
      },
    };
    const plain: Record<string, ItemResponseValue> = {
      q_scale: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Curious,
      },
      q_single: { selectedOption: 'opt_a' },
    };

    const a = JSON.stringify(service.canonicalize(withUids));
    const b = JSON.stringify(service.canonicalize(plain));

    expect(a).toBe(b);
    expect(Object.keys(service.canonicalize(withUids))).toEqual(['q_scale', 'q_single']);
  });

  describe('enumerators in v2 (strings) and v3 (numbers)', () => {
    // Cenário: o mesmo conteúdo em v2 (strings) e v3 (números), com NotApplicable (0), Base (0) e Prefilled (0).
    // Objetivo: as duas leituras dão o mesmo estado interno e o 0 sobrevive em todos os campos.
    it('should parse v2 and v3 into the same enums, keeping every 0 value', () => {
      const v2 = service.parse(
        wrapV2({
          q_scale: {
            primaryScale: 'not_applicable',
            secondaryScale: 'favorite',
            origin: 'base',
            reviewStatus: 'prefilled',
          },
        }),
      );
      const v3 = service.parse(
        JSON.stringify({
          formatVersion: 3,
          answers: { q_scale: { primaryScale: 0, secondaryScale: 5, origin: 0, reviewStatus: 0 } },
        }),
      );

      expect(v3).toEqual(v2);
      expect(v3['q_scale']).toMatchObject({
        primaryScale: ChecklistScaleLevelType.NotApplicable,
        secondaryScale: ChecklistScaleLevelType.Favorite,
        origin: ChecklistItemOriginType.Base,
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });
    });

    // Cenário: payload v3 do link público (numérico, sem origin e reviewStatus), com escala 0 e 4.
    // Objetivo: o leitor identifica o formato pelo formatVersion do conteúdo e mantém o 0 (SF-01).
    it('should parse a public v3 payload without origin and reviewStatus keeping the 0 values', () => {
      const parsed = service.parse(
        JSON.stringify({
          formatVersion: 3,
          answers: { q_scale: { primaryScale: 0, secondaryScale: 4 } },
        }),
      );

      expect(parsed['q_scale']).toMatchObject({
        primaryScale: ChecklistScaleLevelType.NotApplicable,
        secondaryScale: ChecklistScaleLevelType.Enjoy,
      });
      expect(parsed['q_scale'].reviewStatus).toBeUndefined();
    });

    // Cenário: estado com NotApplicable (0), Base (0) e Prefilled (0) serializado.
    // Objetivo: o payload v3 grava os zeros como número, nunca os omite como "falsy".
    it('should serialize v3 numbers and keep the 0 values', () => {
      const payload = JSON.parse(
        service.serialize({
          q_scale: {
            primaryScale: ChecklistScaleLevelType.NotApplicable,
            origin: ChecklistItemOriginType.Base,
            reviewStatus: ChecklistReviewStatusType.Prefilled,
          },
        }),
      ) as { formatVersion: number; answers: Record<string, Record<string, unknown>> };

      expect(payload.formatVersion).toBe(3);
      expect(payload.answers[UID_SCALE]).toEqual({
        questionUid: UID_SCALE,
        legacyId: 'q_scale',
        primaryScale: 0,
        origin: 0,
        reviewStatus: 0,
      });
    });

    // Cenário: valores fora do mapa (número 9, string desconhecida) numa resposta lida da API.
    // Objetivo: ficam em `raw*`, não viram enum e nunca voltam no payload enviado.
    it('should keep unmapped values in raw fields and never send them back', () => {
      const parsed = service.parse(
        JSON.stringify({
          formatVersion: 3,
          answers: {
            q_scale: { primaryScale: 9, secondaryScale: 'ultra', origin: 7, reviewStatus: 'x' },
          },
        }),
      );

      expect(parsed['q_scale']).toEqual({
        questionUid: UID_SCALE,
        legacyId: 'q_scale',
        rawPrimaryScale: 9,
        rawSecondaryScale: 'ultra',
        rawOrigin: 7,
        rawReviewStatus: 'x',
      });
      expect(service.serialize(parsed)).toBe(JSON.stringify({ formatVersion: 3, answers: {} }));
    });
  });

  describe('view mode', () => {
    const preference = { mode: 'classic' as const, updatedAt: '2026-12-01T10:00:00.000Z' };

    // Cenário: O modo Clássico (número 0) é gravado na raiz do payload v3 e lido de volta.
    // Objetivo: Preservar o 0 sem afetar a leitura das respostas.
    it('should write the pair on a v3 payload and read it back without touching answers', () => {
      // Arrange
      const answers = { q_scale: { primaryScale: ChecklistScaleLevelType.Enjoy } };
      const serialized = service.serialize(answers);

      // Act
      const json = service.withViewMode(serialized, preference);

      // Assert
      expect(JSON.parse(json)).toMatchObject({ formatVersion: 3, viewMode: 0 });
      expect(service.readViewMode(json)).toEqual(preference);
      expect(service.parse(json)).toEqual(service.parse(serialized));
    });

    // Cenário: Payload legado v1 usado na contingência sem catálogo.
    // Objetivo: Nunca acrescentar o modo fora do v3.
    it('should leave a legacy payload untouched', () => {
      // Arrange
      const legacy = JSON.stringify({ q_scale: { primaryScale: 'enjoy' } });

      // Act
      const result = service.withViewMode(legacy, preference);

      // Assert
      expect(result).toBe(legacy);
    });

    // Cenário: Par incompleto, modo desconhecido, tipo errado ou data ilegível.
    // Objetivo: Descartar o par inteiro.
    it.each([
      { viewMode: 9, viewModeUpdatedAt: preference.updatedAt },
      { viewMode: 'classic', viewModeUpdatedAt: preference.updatedAt },
      { viewMode: 1 },
      { viewModeUpdatedAt: preference.updatedAt },
      { viewMode: 1, viewModeUpdatedAt: 'ontem' },
    ])('should ignore the invalid pair %p', (pair) => {
      // Arrange
      const json = JSON.stringify({ formatVersion: 3, answers: {}, ...pair });

      // Act
      const result = service.readViewMode(json);

      // Assert
      expect(result).toBeNull();
    });
  });
});

describe('ChecklistAnswersPayloadService with several editions loaded', () => {
  // Cenário: checklist Mínimo ativo e a Completa carregada em seguida (perfil ou link compartilhado).
  // Objetivo: o serialize do Mínimo não muda; só ativar a Completa inclui a pergunta exclusiva dela.
  it('should keep serialize on the active edition when another edition is loaded', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: buildEditionCatalogAdapter(),
          multi: true,
        },
      ],
    });
    const catalog = TestBed.inject(ChecklistCatalogService);
    const payload = TestBed.inject(ChecklistAnswersPayloadService);
    const answers = {
      [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Enjoy },
      [EDITION_COMPLETE_ONLY_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Curious },
    };
    await catalog.ensureEditionActive(ChecklistVersionType.Minimal);
    await firstValueFrom(catalog.load({ version: '3.1', source: 'static' }));
    const before = payload.serialize(answers);

    await firstValueFrom(
      catalog.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Complete,
      }),
    );

    expect(payload.serialize(answers)).toBe(before);
    expect(before).not.toContain(fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID));

    catalog.activate(ChecklistVersionType.Complete);

    expect(payload.serialize(answers)).toContain(
      fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID),
    );
  });
});

describe('ChecklistAnswersPayloadService.parseForSchema', () => {
  // Cenário: Mínima ativa e link da Completa com uma resposta exclusiva da Completa.
  // Objetivo: `parse` (catálogo ativo) descarta a resposta; `parseForSchema` a lê pelo catálogo do link sem trocar o ativo.
  it('should read the answers of another edition without changing the active catalog', async () => {
    // Arrange
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: buildEditionCatalogAdapter(),
          multi: true,
        },
      ],
    });
    const catalog = TestBed.inject(ChecklistCatalogService);
    const payload = TestBed.inject(ChecklistAnswersPayloadService);
    await catalog.ensureEditionActive(ChecklistVersionType.Minimal);
    const complete = await firstValueFrom(
      catalog.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Complete,
      }),
    );
    const rawJson = wrapV2({
      [fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID)]: {
        questionUid: fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID),
        legacyId: EDITION_COMPLETE_ONLY_ITEM_ID,
        primaryScale: 'enjoy',
      },
    });

    // Act
    const withActive = payload.parse(rawJson);
    const withLinkSchema = payload.parseForSchema(rawJson, complete);

    // Assert
    expect(Object.keys(withActive)).toEqual([]);
    expect(Object.keys(withLinkSchema)).toEqual([EDITION_COMPLETE_ONLY_ITEM_ID]);
    expect(catalog.current()?.versionType).toBe(ChecklistVersionType.Minimal);
  });

  // Cenário: JSON ausente, vazio ou inválido.
  // Objetivo: devolver mapa vazio, como o `parse`.
  it.each([null, undefined, '', 'not-json'])('should return an empty map for %p', (rawJson) => {
    // Arrange
    const payload = TestBed.inject(ChecklistAnswersPayloadService);

    // Act
    const result = payload.parseForSchema(rawJson, CATALOG);

    // Assert
    expect(result).toEqual({});
  });

  // Cenário: payload v3 numérico, com e sem resposta de pergunta fora do schema do link.
  // Objetivo: a resposta do schema é lida (mantendo o 0) e a fora do schema é descartada.
  it.each([
    ['only in-schema answers', {}, ['q_scale']],
    ['an answer outside the link schema', { question_unknown_x: { primaryScale: 4 } }, ['q_scale']],
  ])('should read a v3 payload with %s', (_label, extraAnswers, expectedKeys) => {
    // Arrange
    const payload = TestBed.inject(ChecklistAnswersPayloadService);
    const rawJson = JSON.stringify({
      formatVersion: 3,
      answers: { q_scale: { primaryScale: 0 }, ...extraAnswers },
    });

    // Act
    const result = payload.parseForSchema(rawJson, CATALOG);

    // Assert
    expect(Object.keys(result)).toEqual(expectedKeys);
    expect(result['q_scale'].primaryScale).toBe(ChecklistScaleLevelType.NotApplicable);
  });
});

describe('ChecklistAnswersPayloadService other text limit', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    jest.restoreAllMocks();
  });

  // Cenário: "outro" cujo 120º e 121º caracteres formam um emoji (par substituto), sem catálogo carregado.
  // Objetivo: cortar no padrão de 120 sem deixar meio emoji, que a API não conseguiria ler.
  it('should not split a surrogate pair when shortening the other text', () => {
    // Arrange
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ChecklistAnswersPayloadService);
    const json = JSON.stringify({ item_toys: { otherText: `${'a'.repeat(119)}\u{1F600}` } });

    // Act
    const answers = service.parse(json);

    // Assert
    expect(answers['item_toys'].otherText).toBe('a'.repeat(119));
  });
});

describe('ChecklistAnswersPayloadService with a retired question', () => {
  // Cenário: payload v3 salvo com a resposta de uma pergunta já removida da Completa real e outra ainda válida.
  // Objetivo: `parse` descarta só a aposentada, sem erro, e `serialize` não a reenvia.
  it('should drop the answer of a retired question and keep the others', async () => {
    // Arrange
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
    await TestBed.inject(ChecklistCatalogService).ensureEditionActive(
      ChecklistVersionType.Complete,
    );
    const service = TestBed.inject(ChecklistAnswersPayloadService);
    const retiredUid = 'question_0609eec6-567b-40e4-8c84-214e77d9b9ca';
    const validUid = 'question_9fbd6b27-1ea9-4b43-97ec-e5ad60aff16c';
    const rawJson = JSON.stringify({
      formatVersion: 3,
      answers: {
        [retiredUid]: {
          questionUid: retiredUid,
          legacyId: 'item_attraction_amputees',
          selectedOption: 'opt_aam_curious',
          selectedOptionUid: 'option_6cea662c-540d-4dc8-9c67-6b710f5f1f4e',
        },
        [validUid]: {
          questionUid: validUid,
          legacyId: 'item_attraction_older_partners',
          selectedOption: 'opt_aop_curious',
        },
      },
    });

    // Act
    const parsed = service.parse(rawJson);
    const wire = JSON.parse(service.serialize(parsed)) as { answers: Record<string, unknown> };

    // Assert
    expect(Object.keys(parsed)).toEqual(['item_attraction_older_partners']);
    expect(Object.keys(wire.answers)).toEqual([validUid]);
  });
});

describe('ChecklistAnswersPayloadService with an edited catalog', () => {
  // Catálogo atual: `q_removed` e a opção `opt_gone` saíram; `q_added` entrou.
  const EDITED = buildSchema({
    groups: [
      buildGroup({
        id: 'g1',
        items: [
          { id: 'q_single', type: ChecklistQuestionType.SingleChoice, options: ['opt_a'] },
          { id: 'q_multi', type: ChecklistQuestionType.MultipleChoice, options: ['opt_c'] },
          { id: 'q_added', type: ChecklistQuestionType.ScaleMatrix },
        ],
      }),
    ],
  });
  const STORED = {
    q_removed: { primaryScale: ChecklistScaleLevelType.Enjoy },
    q_single: { selectedOption: 'opt_gone', selectedOptionUid: fixtureUid('option', 'opt_gone') },
    q_multi: { selectedOptions: ['opt_c', 'opt_gone'] },
  };
  const EXPECTED_ANSWERED = ['q_multi'];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: { kind: 'static', load: () => of(EDITED) },
          multi: true,
        },
      ],
    });
    await TestBed.inject(ChecklistCatalogService).ensureEditionActive(ChecklistVersionType.Minimal);
  });

  // Cenário: respostas da conta gravadas antes da edição do catálogo.
  // Objetivo: pergunta e opção removidas somem sem erro, a nova fica sem resposta e nada volta no envio.
  it('should drop removed questions and options from the account answers', () => {
    // Arrange
    const service = TestBed.inject(ChecklistAnswersPayloadService);

    // Act
    const parsed = service.parse(JSON.stringify({ formatVersion: 3, answers: STORED }));
    const wire = JSON.parse(service.serialize(parsed)) as { answers: Record<string, unknown> };

    // Assert
    expect(Object.keys(parsed)).toEqual(EXPECTED_ANSWERED);
    expect(parsed['q_multi'].selectedOptions).toEqual(['opt_c']);
    expect(Object.keys(wire.answers)).toEqual([fixtureUid('question', 'q_multi')]);
    expect(JSON.stringify(wire)).not.toContain('opt_gone');
  });

  // Cenário: rascunho local antigo comparado com a conta já sem os itens removidos.
  // Objetivo: as duas leituras têm o mesmo conteúdo, sem conflito falso.
  it('should compare an old local draft as equal to the account answers', () => {
    // Arrange
    const service = TestBed.inject(ChecklistAnswersPayloadService);
    const state = TestBed.inject(ChecklistStateService);
    const remote = service.parse(
      JSON.stringify({ formatVersion: 3, answers: { q_multi: { selectedOptions: ['opt_c'] } } }),
    );

    // Act
    state.restoreFromEncryptedAutosave({
      versionType: ChecklistVersionType.Minimal,
      answers: STORED,
      savedAt: '2026-12-25T10:00:00Z',
    });

    // Assert
    expect(Object.keys(state.answers())).toEqual(EXPECTED_ANSWERED);
    expect(service.canonicalize(state.answers())).toEqual(service.canonicalize(remote));
  });

  // Cenário: importação de um JSON exportado antes da edição do catálogo.
  // Objetivo: importar sem erro só o que ainda existe.
  it('should import only what still exists in the catalog', async () => {
    // Arrange
    const state = TestBed.inject(ChecklistStateService);

    // Act
    await state.importDraftWithEdition({
      schemaVersion: '3.1',
      exportedAt: '2026-12-25T10:00:00Z',
      language: 'pt-BR',
      answers: STORED,
    });

    // Assert
    expect(Object.keys(state.answers())).toEqual(EXPECTED_ANSWERED);
    expect(state.answers()['q_multi'].selectedOptions).toEqual(['opt_c']);
  });
});

describe('ChecklistAnswersPayloadService merged questions', () => {
  const [{ targetId, retiredId, retiredUid }] = MERGED_QUESTIONS;
  const PHONE_CATALOG = buildSchema({
    groups: [
      buildGroup({
        id: 'g1',
        items: [{ id: targetId }, { id: 'item_bondage' }, { id: 'item_exhibitionism' }],
      }),
    ],
  });
  const TARGET_UID = fixtureUid('question', targetId);
  const RETIRED_ANSWER = {
    primaryScale: ChecklistScaleLevelType.Favorite,
    secondaryScale: ChecklistScaleLevelType.Curious,
  };
  const wrapV3 = (answers: Record<string, unknown>): string =>
    JSON.stringify({ formatVersion: 3, answers });
  let service: ChecklistAnswersPayloadService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: { kind: 'static', load: () => of(PHONE_CATALOG) },
          multi: true,
        },
      ],
    });
    TestBed.inject(ChecklistCatalogService).load({ version: '2.0', source: 'static' }).subscribe();
    service = TestBed.inject(ChecklistAnswersPayloadService);
  });

  // Cenário: só a pergunta aposentada foi respondida, chaveada por UID, por id ou identificada dentro da entrada.
  // Objetivo: a resposta vale para a que permanece, com o par UID/ID dela.
  it.each([
    ['uid key', retiredUid, {}],
    ['id key', retiredId, {}],
    ['inner questionUid', 'unrelated', { questionUid: retiredUid }],
    ['inner legacyId', 'unrelated', { legacyId: retiredId }],
  ])('should read the retired answer as the remaining one by %s', (_, key, identity) => {
    // Arrange
    const json = wrapV3({ [key]: { ...identity, ...RETIRED_ANSWER } });

    // Act
    const result = service.parse(json);

    // Assert
    expect(result).toEqual({
      [targetId]: { ...RETIRED_ANSWER, questionUid: TARGET_UID, legacyId: targetId },
    });
  });

  // Cenário: as duas respondidas, em qualquer ordem de chaves; a que permanece tem um só papel ou o valor 0.
  // Objetivo: vale a que permanece, inteira, sem herdar papel da aposentada.
  it.each([
    ['both roles', { primaryScale: 1, secondaryScale: 2 }],
    ['primary role only', { primaryScale: 1 }],
    ['secondary role only', { secondaryScale: 1 }],
    ['primary value zero', { primaryScale: 0 }],
    ['secondary value zero', { secondaryScale: 0 }],
  ])('should keep the remaining answer with %s in any key order', (_, kept) => {
    // Arrange
    const targetFirst = wrapV3({ [TARGET_UID]: kept, [retiredUid]: RETIRED_ANSWER });
    const retiredFirst = wrapV3({ [retiredUid]: RETIRED_ANSWER, [TARGET_UID]: kept });

    // Act
    const results = [service.parse(targetFirst), service.parse(retiredFirst)];

    // Assert
    for (const result of results) {
      expect(result).toEqual({
        [targetId]: { ...kept, questionUid: TARGET_UID, legacyId: targetId },
      });
    }
  });

  // Cenário: a que permanece tem primaryScale 99, fora do mapa, e a aposentada tem 3.
  // Objetivo: a que permanece vence e o bruto é preservado.
  it('should keep the raw unmapped scale of the remaining answer', () => {
    // Arrange
    const json = wrapV3({ [retiredUid]: { primaryScale: 3 }, [TARGET_UID]: { primaryScale: 99 } });

    // Act
    const result = service.parse(json);

    // Assert
    expect(result[targetId].rawPrimaryScale).toBe(99);
    expect(result[targetId].primaryScale).toBeUndefined();
  });

  // Cenário: a que permanece foi gravada sem escala em nenhum papel.
  // Objetivo: a resposta aposentada entra inteira no lugar dela.
  it('should use the retired answer when the remaining one has no scale', () => {
    // Arrange
    const json = wrapV3({
      [retiredUid]: { primaryScale: 0 },
      [TARGET_UID]: { reviewStatus: ChecklistReviewStatusType.Reviewed },
    });

    // Act
    const result = service.parse(json);

    // Assert
    expect(result[targetId]).toEqual({
      primaryScale: 0,
      questionUid: TARGET_UID,
      legacyId: targetId,
    });
  });

  // Cenário: leitura de um link compartilhado, pelo catálogo informado.
  // Objetivo: a unificação também vale fora do catálogo ativo.
  it('should merge when parsing for a given schema', () => {
    // Arrange
    const json = wrapV3({ [retiredUid]: RETIRED_ANSWER });

    // Act
    const result = service.parseForSchema(json, PHONE_CATALOG);

    // Assert
    expect(result[targetId]).toMatchObject(RETIRED_ANSWER);
  });

  // Cenário: rascunho local com o id antigo comparado com a conta já unificada.
  // Objetivo: não há conflito falso.
  it('should canonicalize the old and the merged answers equally', () => {
    // Arrange
    const local = service.parse(JSON.stringify({ [retiredId]: RETIRED_ANSWER }));
    const remote = service.parse(wrapV3({ [TARGET_UID]: RETIRED_ANSWER }));

    // Act
    const canonical = [service.canonicalize(local), service.canonicalize(remote)];

    // Assert
    expect(canonical[0]).toEqual(canonical[1]);
  });

  // Cenário: resposta de pergunta retirada sem transferência.
  // Objetivo: descartar sem tocar nas demais.
  it.each([
    'item_public_visible_bondage',
    'item_name_change',
    'item_small_penis_humiliation',
    'item_sexual_inadequacy_humiliation',
    'item_public_verbal_humiliation',
    'item_emasculation',
    'item_privacy_removal',
  ])('should drop the retired %s answer without touching other questions', (removedId) => {
    // Arrange
    const json = JSON.stringify({
      [removedId]: { primaryScale: ChecklistScaleLevelType.Favorite },
      item_bondage: { primaryScale: 1 },
      item_exhibitionism: { secondaryScale: 0 },
    });

    // Act
    const result = service.parse(json);

    // Assert
    expect(Object.keys(result).sort()).toEqual(['item_bondage', 'item_exhibitionism']);
    expect(result['item_bondage']).toMatchObject({ primaryScale: 1 });
    expect(result['item_exhibitionism']).toMatchObject({ secondaryScale: 0 });
  });

  // Cenário: integridade do mapa contra a Completa publicada.
  // Objetivo: o destino existe e é de escala; o id aposentado não existe mais.
  it('should point to existing scale questions and to ids no longer in the catalog', () => {
    // Arrange
    const items = (rawComplete as unknown as RawChecklistCatalog).groups.flatMap((g) => g.items);

    // Act
    const targets = MERGED_QUESTIONS.map((merged) => items.find((i) => i.id === merged.targetId));
    const revived = MERGED_QUESTIONS.filter((merged) =>
      items.some((i) => i.id === merged.retiredId || i.questionUid === merged.retiredUid),
    );

    // Assert
    expect(targets.map((item) => item?.type)).toEqual(
      MERGED_QUESTIONS.map(() => ChecklistQuestionType.ScaleMatrix),
    );
    expect(revived).toEqual([]);
  });
});
