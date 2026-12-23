import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import {
  buildEditionCatalogAdapter,
  buildGroup,
  buildSchema,
  EDITION_COMPLETE_ONLY_ITEM_ID,
} from '../testing/checklist-schema.fixtures';
import { AnswerKeyResolver } from './answer-key-resolver.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistQuestionType, ChecklistVersionType } from '../models/enums';

const CATALOG: RawChecklistCatalog = buildSchema({
  groups: [
    buildGroup({
      id: 'g1',
      items: [
        {
          id: 'q_choice',
          type: ChecklistQuestionType.SingleChoice,
          options: [{ id: 'opt_a' }, { id: 'opt_b' }],
        },
        { id: 'q_scale', type: ChecklistQuestionType.ScaleMatrix },
      ],
    }),
  ],
});

describe('AnswerKeyResolver', () => {
  let resolver: AnswerKeyResolver;
  let questionUid: string;
  let optionAUid: string;
  let optionBUid: string;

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
    const catalog = TestBed.inject(ChecklistCatalogService);
    catalog.load({ version: '1.1.0', source: 'static' }).subscribe();
    resolver = TestBed.inject(AnswerKeyResolver);

    const item = resolver.itemByKey('q_choice');
    questionUid = item?.questionUid ?? '';
    optionAUid = item?.options?.[0].optionUid ?? '';
    optionBUid = item?.options?.[1].optionUid ?? '';
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should round-trip question UID and legacy id', () => {
    // Cenário: ida e volta entre ID legado e UID da pergunta.
    // Objetivo: ambos os sentidos resolvem o mesmo item.
    expect(questionUid).toMatch(/^question_/);
    expect(resolver.toQuestionUid('q_choice')).toBe(questionUid);
    expect(resolver.toQuestionUid(questionUid)).toBe(questionUid);
    expect(resolver.toLegacyId(questionUid)).toBe('q_choice');
    expect(resolver.toLegacyId('q_choice')).toBe('q_choice');
    expect(resolver.itemByKey(questionUid)).toBe(resolver.itemByKey('q_choice'));
  });

  it('should round-trip option UID and legacy id', () => {
    // Cenário: ida e volta entre ID legado e UID da opção.
    // Objetivo: ambos os sentidos resolvem a mesma opção.
    expect(resolver.optionUid(questionUid, 'opt_a')).toBe(optionAUid);
    expect(resolver.optionUid(questionUid, optionAUid)).toBe(optionAUid);
    expect(resolver.optionLegacyId(questionUid, optionAUid)).toBe('opt_a');
    expect(resolver.optionLegacyId('q_choice', 'opt_b')).toBe('opt_b');
  });

  it('should return null for unknown keys', () => {
    // Cenário: chaves que não existem no catálogo.
    // Objetivo: null em todas as consultas.
    expect(resolver.toQuestionUid('nope')).toBeNull();
    expect(resolver.toLegacyId('question_nope')).toBeNull();
    expect(resolver.itemByKey('nope')).toBeNull();
    expect(resolver.optionUid(questionUid, 'nope')).toBeNull();
    expect(resolver.optionLegacyId('nope', 'opt_a')).toBeNull();
  });

  it('should complete the pair from a legacy answer (v1)', () => {
    // Cenário: resposta v1 só com ID legado.
    // Objetivo: UID da pergunta e da opção preenchidos.
    const result = resolver.normalizePair({ legacyId: 'q_choice', selectedOption: 'opt_a' });

    expect(result.questionUid).toBe(questionUid);
    expect(result.legacyId).toBe('q_choice');
    expect(result.selectedOptionUid).toBe(optionAUid);
    expect(result.selectedOption).toBe('opt_a');
  });

  it('should complete the pair from a UID answer (v2) with multiple options', () => {
    // Cenário: resposta v2 só com UIDs e múltipla escolha.
    // Objetivo: IDs legados preenchidos na mesma ordem.
    const result = resolver.normalizePair({
      questionUid,
      selectedOptionUids: [optionBUid, optionAUid],
    });

    expect(result.legacyId).toBe('q_choice');
    expect(result.selectedOptions).toEqual(['opt_b', 'opt_a']);
    expect(result.selectedOptionUids).toEqual([optionBUid, optionAUid]);
  });

  it('should keep the UID when the pair disagrees', () => {
    // Cenário: UID aponta para q_choice, ID legado para q_scale; opção UID x ID divergem.
    // Objetivo: o UID prevalece (R-08).
    const result = resolver.normalizePair({
      questionUid,
      legacyId: 'q_scale',
      selectedOptionUid: optionAUid,
      selectedOption: 'opt_b',
    });

    expect(result.questionUid).toBe(questionUid);
    expect(result.legacyId).toBe('q_choice');
    expect(result.selectedOptionUid).toBe(optionAUid);
    expect(result.selectedOption).toBe('opt_a');
  });

  it('should return the answer unchanged when the question is unknown', () => {
    // Cenário: nenhuma chave resolve.
    // Objetivo: mesma referência devolvida.
    const answer = { legacyId: 'nope', selectedOption: 'x' };

    expect(resolver.normalizePair(answer)).toBe(answer);
  });

  it('should preserve the free-text option value that has no UID', () => {
    // Cenário: opção "__other__" não existe no catálogo.
    // Objetivo: valor preservado e UID nulo.
    const result = resolver.normalizePair({ legacyId: 'q_choice', selectedOption: '__other__' });

    expect(result.selectedOption).toBe('__other__');
    expect(result.selectedOptionUid).toBeNull();
  });

  it('should resolve the item through the fallback key when the answer has no keys', () => {
    // Cenário: resposta sem chaves, com a chave do mapa de respostas.
    // Objetivo: par completado a partir do fallbackKey.
    const result = resolver.normalizePair({}, 'q_scale');

    expect(result.legacyId).toBe('q_scale');
    expect(result.questionUid).toBe(resolver.toQuestionUid('q_scale'));
  });

  it('should pad the shorter array when selectedOptions and selectedOptionUids differ in length', () => {
    // Cenário: dois UIDs e apenas um ID legado (arrays de tamanhos diferentes).
    // Objetivo: usar o maior tamanho e completar o par de cada posição.
    const result = resolver.normalizePair({
      questionUid,
      selectedOptionUids: [optionAUid, optionBUid],
      selectedOptions: ['opt_a'],
    });

    expect(result.selectedOptionUids).toEqual([optionAUid, optionBUid]);
    expect(result.selectedOptions).toEqual(['opt_a', 'opt_b']);
  });

  it('should preserve __other__ with a null UID in multiple options', () => {
    // Cenário: múltipla escolha com opção conhecida e "__other__" com UID nulo.
    // Objetivo: "__other__" preservado com UID nulo na mesma posição.
    const result = resolver.normalizePair({
      questionUid,
      selectedOptionUids: [optionAUid, null],
      selectedOptions: ['opt_a', '__other__'],
    });

    expect(result.selectedOptionUids).toEqual([optionAUid, null]);
    expect(result.selectedOptions).toEqual(['opt_a', '__other__']);
  });

  it('should keep an unknown UID without legacy id and map its legacy slot to an empty string', () => {
    // Cenário: UID desconhecido sem ID legado correspondente.
    // Objetivo: refletir o comportamento atual: UID preservado e ID legado vazio na mesma posição.
    const result = resolver.normalizePair({
      questionUid,
      selectedOptionUids: ['option_unknown'],
    });

    expect(result.selectedOptionUids).toEqual(['option_unknown']);
    expect(result.selectedOptions).toEqual(['']);
  });
});

describe('AnswerKeyResolver with several editions loaded', () => {
  // Cenário: Mínima ativa e Completa carregada em seguida; depois a Completa é ativada.
  // Objetivo: o resolver só enxerga a pergunta exclusiva da Completa quando a edição dela está ativa.
  it('should resolve keys from the active edition only', async () => {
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
    const resolver = TestBed.inject(AnswerKeyResolver);
    await firstValueFrom(catalog.load({ version: '3.1', source: 'static' }));
    await firstValueFrom(
      catalog.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Complete,
      }),
    );

    expect(resolver.itemByKey(EDITION_COMPLETE_ONLY_ITEM_ID)).toBeNull();

    catalog.activate(ChecklistVersionType.Complete);

    expect(resolver.itemByKey(EDITION_COMPLETE_ONLY_ITEM_ID)?.id).toBe(
      EDITION_COMPLETE_ONLY_ITEM_ID,
    );
  });
});
