import { ItemResponseValue, ResolvedPreviewTexts } from '../../../../../core/models';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
} from '../../../../../core/models/enums';
import { buildGroup, buildSchema } from '../../../../../core/testing/checklist-schema.fixtures';
import { SharedScaleFilterId } from './shared-checklist-filter.model';
import {
  countItemsByScale,
  filterSharedChecklist,
  normalizeSearchText,
} from './shared-checklist-filter.util';

const TEST_SCHEMA = buildSchema({
  scales: [
    {
      id: ChecklistScaleLevelType.NotApplicable,
      value: ChecklistScaleLevelType.NotApplicable,
      order: 1,
      color: '#546E7A',
      contrastColor: '#FFFFFF',
      icon: 'fa-solid fa-circle-minus',
    },
    {
      id: ChecklistScaleLevelType.HardLimit,
      value: ChecklistScaleLevelType.HardLimit,
      order: 2,
      color: '#D32F2F',
      contrastColor: '#FFFFFF',
      icon: 'fa-solid fa-ban',
    },
    {
      id: ChecklistScaleLevelType.SoftLimit,
      value: ChecklistScaleLevelType.SoftLimit,
      order: 3,
      color: '#F57C00',
      contrastColor: '#111827',
      icon: 'fa-solid fa-triangle-exclamation',
    },
    {
      id: ChecklistScaleLevelType.Curious,
      value: ChecklistScaleLevelType.Curious,
      order: 4,
      color: '#FBC02D',
      contrastColor: '#111827',
      icon: 'fa-solid fa-compass',
    },
    {
      id: ChecklistScaleLevelType.Enjoy,
      value: ChecklistScaleLevelType.Enjoy,
      order: 5,
      color: '#388E3C',
      contrastColor: '#FFFFFF',
      icon: 'fa-solid fa-circle-check',
    },
    {
      id: ChecklistScaleLevelType.Favorite,
      value: ChecklistScaleLevelType.Favorite,
      order: 6,
      color: '#7B1FA2',
      contrastColor: '#FFFFFF',
      icon: 'fa-solid fa-heart',
    },
  ],
  groups: [
    buildGroup({
      id: 'group_bondage',
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [
        { id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix },
        { id: 'item_cuffs', type: ChecklistQuestionType.ScaleMatrix },
      ],
    }),
    buildGroup({
      id: 'group_sensory',
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: [
        { id: 'item_sensation', type: ChecklistQuestionType.ScaleMatrix },
        { id: 'item_na', type: ChecklistQuestionType.ScaleMatrix },
        { id: 'item_unanswered', type: ChecklistQuestionType.ScaleMatrix },
      ],
    }),
    buildGroup({
      id: 'group_general_info',
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: [
        { id: 'item_single', type: ChecklistQuestionType.SingleChoice },
        { id: 'item_multi', type: ChecklistQuestionType.MultipleChoice },
        { id: 'item_text', type: ChecklistQuestionType.RestrictedText },
      ],
    }),
  ],
});

const TEST_TEXTS: ResolvedPreviewTexts = {
  title: 'Checklist',
  schemaVersionLabel: '3.1',
  generatedAtLabel: 'Gerado em',
  generatedAtValue: '2026-12-26',
  notAnsweredLabel: 'Não respondido',
  otherLabel: 'Outro',
  optOutLabels: {
    notApplicable: 'Não se aplica',
    preferNot: 'Prefiro não responder',
    groupLabel: 'Outras respostas',
    exclusiveHint: 'Marcar uma destas substitui a resposta.',
  },
  scales: {},
  roles: {},
  groups: {
    group_bondage: { title: 'Bondage e Cordas' },
    group_sensory: { title: 'Sensações e Estímulos' },
    group_general_info: { title: 'Informações Gerais' },
  },
  items: {
    item_rope: { label: 'Corda de algodão' },
    item_cuffs: { label: 'Algemas acolchoadas' },
    item_sensation: { label: 'Sensação térmica' },
    item_na: { label: 'Item não aplicável' },
    item_unanswered: { label: 'Item pendente' },
    item_single: { label: 'Preferência única' },
    item_multi: { label: 'Corda favorita (múltipla)' },
    item_text: { label: 'Observações livres' },
  },
  options: {},
};

const TEST_ANSWERS: Record<string, ItemResponseValue> = {
  // Papel principal = Enjoy, secundário = HardLimit (deve aparecer em HardLimit!)
  item_rope: {
    primaryScale: ChecklistScaleLevelType.Enjoy,
    secondaryScale: ChecklistScaleLevelType.HardLimit,
  },
  item_cuffs: {
    primaryScale: ChecklistScaleLevelType.SoftLimit,
    secondaryScale: ChecklistScaleLevelType.Curious,
  },
  // Papel único com secondaryScale residual (deve ser ignorado)
  item_sensation: {
    primaryScale: ChecklistScaleLevelType.Favorite,
    secondaryScale: ChecklistScaleLevelType.HardLimit,
  },
  // Nível 0 é resposta válida e distinta de undefined
  item_na: {
    primaryScale: ChecklistScaleLevelType.NotApplicable,
  },
  item_single: {
    optOut: ChecklistOptOutType.NotApplicable,
  },
  item_multi: {
    selectedOptions: ['opt_a'],
  },
  item_text: {
    customText: 'Texto livre',
  },
};

describe('shared-checklist-filter.util', () => {
  // Cenário: normalização de texto para busca tolerante a acentos, caixa e espaços extras.
  it('should normalize accents, case and surrounding whitespace', () => {
    // Arrange & Act & Assert
    expect(normalizeSearchText('  Sensação  ')).toBe('sensacao');
    expect(normalizeSearchText('CORDA')).toBe('corda');
    expect(normalizeSearchText('ÉÀÜÇ')).toBe('eauc');
  });

  // Cenário: nenhum filtro selecionado.
  // Objetivo: preservar a referência exata do schema original e indicar isFiltered = false.
  it('should return original schema reference when no filter is active', () => {
    // Arrange & Act
    const result = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set(),
      query: '   ',
    });

    // Assert
    expect(result.isFiltered).toBe(false);
    expect(result.schema).toBe(TEST_SCHEMA);
    expect(result.shownCount).toBe(8);
    expect(result.totalCount).toBe(8);
  });

  // Cenário: schema nulo.
  it('should return empty result when schema is null', () => {
    // Arrange & Act
    const result = filterSharedChecklist({
      schema: null,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set([ChecklistScaleLevelType.HardLimit]),
      query: 'corda',
    });

    // Assert
    expect(result).toEqual({
      schema: null,
      shownCount: 0,
      totalCount: 0,
      isFiltered: false,
    });
  });

  // Cenário: busca sem acento pelo nome da prática.
  it('should match practice labels ignoring accents and case', () => {
    // Arrange & Act
    const result = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set(),
      query: 'sensacao',
    });

    // Assert
    expect(result.isFiltered).toBe(true);
    expect(result.shownCount).toBe(1);
    expect(result.schema?.groups.map((g) => g.id)).toEqual(['group_sensory']);
    expect(result.schema?.groups[0].items.map((i) => i.id)).toEqual(['item_sensation']);
  });

  // Cenário: D3(b) — busca pelo título da categoria.
  // Objetivo: trazer todos os itens do grupo correspondente.
  it('should include all group items when query matches category title', () => {
    // Arrange & Act
    const result = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set(),
      query: 'estimulos',
      matchCategory: true,
    });

    // Assert
    expect(result.shownCount).toBe(3);
    expect(result.schema?.groups.map((g) => g.id)).toEqual(['group_sensory']);
  });

  // Cenário: D3(a) — busca apenas no nome da prática quando matchCategory = false.
  it('should not match category title when matchCategory is false', () => {
    // Arrange & Act
    const result = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set(),
      query: 'estimulos',
      matchCategory: false,
    });

    // Assert
    expect(result.shownCount).toBe(0);
    expect(result.schema?.groups).toEqual([]);
  });

  // Cenário: filtro por uma única escala (HardLimit) com papéis duplos e papel único.
  // Objetivo: incluir item com HardLimit apenas no secundário e ignorar secondaryScale residual em item general.
  it('should match HardLimit in secondary role of dual-role items and ignore residual secondaryScale in single-role items', () => {
    // Arrange & Act
    const result = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set([ChecklistScaleLevelType.HardLimit]),
      query: '',
    });

    // Assert
    expect(result.shownCount).toBe(1);
    expect(result.schema?.groups.map((g) => g.id)).toEqual(['group_bondage']);
    expect(result.schema?.groups[0].items.map((i) => i.id)).toEqual(['item_rope']);
  });

  // Cenário: combinação de múltiplas escalas (OR).
  it('should combine multiple selected scales using OR semantics', () => {
    // Arrange
    const scaleIds = new Set<SharedScaleFilterId>([
      ChecklistScaleLevelType.HardLimit,
      ChecklistScaleLevelType.SoftLimit,
    ]);

    // Act
    const result = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds,
      query: '',
    });

    // Assert
    expect(result.shownCount).toBe(2);
    expect(result.schema?.groups[0].items.map((i) => i.id)).toEqual(['item_rope', 'item_cuffs']);
  });

  // Cenário: combinação de busca E escalas (AND) e exclusão de perguntas sem escala.
  it('should combine search and scale filters using AND and hide non-scale questions when scale is active', () => {
    // Arrange & Act
    const result = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set([ChecklistScaleLevelType.HardLimit]),
      query: 'CORDA',
    });

    // Assert
    // item_multi também tem "Corda" no nome, mas é MultipleChoice e deve ficar oculto
    expect(result.shownCount).toBe(1);
    expect(result.schema?.groups.map((g) => g.id)).toEqual(['group_bondage']);
    expect(result.schema?.groups[0].items.map((i) => i.id)).toEqual(['item_rope']);
  });

  // Cenário: diferenciação estrita entre NotApplicable (0) e não respondido (undefined).
  it('should treat scale level 0 as distinct from not_answered (undefined)', () => {
    // Arrange & Act
    const naResult = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set([ChecklistScaleLevelType.NotApplicable]),
      query: '',
    });
    const unansweredResult = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set(['not_answered']),
      query: '',
    });

    // Assert
    expect(naResult.schema?.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual(['item_na']);
    expect(unansweredResult.schema?.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual([
      'item_unanswered',
    ]);
  });

  // Cenário: perguntas sem escala com apenas busca ativa.
  it('should include SingleChoice, MultipleChoice and RestrictedText when only search is active', () => {
    // Arrange & Act
    const singleResult = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set(),
      query: 'preferencia unica',
    });
    const multiResult = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set(),
      query: 'multipla',
    });
    const textResult = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set(),
      query: 'observacoes',
    });

    // Assert
    expect(singleResult.schema?.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual([
      'item_single',
    ]);
    expect(multiResult.schema?.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual([
      'item_multi',
    ]);
    expect(textResult.schema?.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual([
      'item_text',
    ]);
  });

  // Cenário: remoção de categorias vazias e verificação das contagens por escala.
  it('should remove empty groups and compute accurate scale counts respecting query and role rules', () => {
    // Arrange & Act
    const countsAll = countItemsByScale(TEST_SCHEMA, TEST_ANSWERS, TEST_TEXTS, '');
    const countsBondage = countItemsByScale(TEST_SCHEMA, TEST_ANSWERS, TEST_TEXTS, 'corda');

    // Assert
    expect(countsAll.get(ChecklistScaleLevelType.NotApplicable)).toBe(1);
    expect(countsAll.get(ChecklistScaleLevelType.HardLimit)).toBe(1);
    expect(countsAll.get(ChecklistScaleLevelType.SoftLimit)).toBe(1);
    expect(countsAll.get(ChecklistScaleLevelType.Curious)).toBe(1);
    expect(countsAll.get(ChecklistScaleLevelType.Enjoy)).toBe(1);
    expect(countsAll.get(ChecklistScaleLevelType.Favorite)).toBe(1);
    expect(countsAll.get('not_answered')).toBe(1);

    // A busca por "corda" casa o grupo "Bondage e Cordas" (item_rope e item_cuffs) e item_multi (sem escala)
    expect(countsBondage.get(ChecklistScaleLevelType.HardLimit)).toBe(1);
    expect(countsBondage.get(ChecklistScaleLevelType.Enjoy)).toBe(1);
    expect(countsBondage.get(ChecklistScaleLevelType.SoftLimit)).toBe(1);
    expect(countsBondage.get(ChecklistScaleLevelType.Curious)).toBe(1);
    expect(countsBondage.get(ChecklistScaleLevelType.Favorite)).toBe(0);
    expect(countsBondage.get(ChecklistScaleLevelType.NotApplicable)).toBe(0);
    expect(countsBondage.get('not_answered')).toBe(0);
  });

  // Cenário: escopo de papel explícito (primary / secondary).
  it('should respect explicit primary and secondary roleScope', () => {
    // Arrange & Act
    const primaryHardLimit = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set([ChecklistScaleLevelType.HardLimit]),
      query: '',
      roleScope: 'primary',
    });
    const secondaryHardLimit = filterSharedChecklist({
      schema: TEST_SCHEMA,
      answers: TEST_ANSWERS,
      texts: TEST_TEXTS,
      scaleIds: new Set([ChecklistScaleLevelType.HardLimit]),
      query: '',
      roleScope: 'secondary',
    });

    // Assert
    expect(primaryHardLimit.shownCount).toBe(0);
    expect(secondaryHardLimit.schema?.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual([
      'item_rope',
    ]);
  });
});
