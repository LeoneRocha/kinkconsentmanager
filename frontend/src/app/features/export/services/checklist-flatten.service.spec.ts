import { TEST_OPT_OUT_LABELS } from '../../../core/testing/opt-out-labels.fixtures';
import { TestBed } from '@angular/core/testing';
import {
  ChecklistSchema,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
  ResolvedPreviewTexts,
} from '../../../core/models';
import { ChecklistFlattenService } from './checklist-flatten.service';
import {
  buildCompleteEditionSchema,
  buildGroup,
  buildMinimalEditionSchema,
  EDITION_COMPLETE_ONLY_CHOICE_ID,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  EDITION_SHARED_ITEM_ID,
} from '../../../core/testing/checklist-schema.fixtures';
import {
  ChecklistItemOriginType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
} from '../../../core/models/enums';

const MOCK_SCHEMA: ChecklistSchema = {
  schemaVersion: '1.0.0',
  scales: [
    {
      id: ChecklistScaleLevelType.HardLimit,
      order: 1,
      color: '#D32F2F',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-ban',
    },
    {
      id: ChecklistScaleLevelType.SoftLimit,
      order: 2,
      color: '#F57C00',
      contrastColor: '#111827',
      icon: 'pi pi-exclamation-triangle',
    },
    {
      id: ChecklistScaleLevelType.Curious,
      order: 3,
      color: '#FBC02D',
      contrastColor: '#111827',
      icon: 'pi pi-question-circle',
    },
    {
      id: ChecklistScaleLevelType.Enjoy,
      order: 4,
      color: '#388E3C',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-check-circle',
    },
    {
      id: ChecklistScaleLevelType.Favorite,
      order: 5,
      color: '#7B1FA2',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-heart-fill',
    },
  ],
  groups: [
    buildGroup({
      id: 'grp_bondage',
      order: 2,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [
        { id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix },
        {
          id: 'item_collar',
          type: ChecklistQuestionType.ScaleMatrix,
          rolePairId: ChecklistRolePairType.DominantSubmissive,
        },
        {
          id: 'item_self_tie',
          type: ChecklistQuestionType.ScaleMatrix,
          dualRole: false,
          rolePairId: ChecklistRolePairType.General,
        },
      ],
    }),
    buildGroup({
      id: 'grp_safety',
      order: 1,
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: [
        {
          id: 'item_safeword',
          type: ChecklistQuestionType.SingleChoice,
          options: ['opt_traffic', 'opt_custom'],
          allowOtherOption: true,
        },
        {
          id: 'item_aftercare',
          type: ChecklistQuestionType.MultipleChoice,
          options: ['opt_cuddle', 'opt_water'],
          allowOtherOption: true,
        },
        {
          id: 'item_allergies',
          type: ChecklistQuestionType.RestrictedText,
          maxLength: 300,
        },
      ],
    }),
  ],
};

const MOCK_TEXTS: ResolvedPreviewTexts = {
  title: 'Checklist',
  schemaVersionLabel: 'Schema Version',
  generatedAtLabel: 'Generated at',
  generatedAtValue: '2026-11-22 18:00',
  notAnsweredLabel: 'Not answered',
  otherLabel: 'Other',
  optOutLabels: TEST_OPT_OUT_LABELS,
  scales: {
    hard_limit: 'Hard Limit',
    soft_limit: 'Soft Limit',
    curious: 'Curious',
    enjoy: 'Enjoy',
    favorite: 'Favorite',
  },
  roles: {
    giving_receiving: { primary: 'Giving', secondary: 'Receiving' },
    dominant_submissive: { primary: 'Dominant', secondary: 'Submissive' },
    general: { primary: 'General' },
  },
  groups: {
    grp_safety: { title: 'Safety & Health' },
    grp_bondage: { title: 'Bondage' },
  },
  items: {
    item_safeword: { label: 'Safeword System' },
    item_aftercare: { label: 'Aftercare' },
    item_allergies: { label: 'Allergies' },
    item_rope: { label: 'Rope Bondage' },
    item_collar: { label: 'Collar Protocol' },
    item_self_tie: { label: 'Self-tying' },
  },
  options: {
    opt_traffic: 'Traffic Light',
    opt_custom: 'Custom Word',
    opt_cuddle: 'Cuddling',
    opt_water: 'Hydration',
  },
};

describe('ChecklistFlattenService', () => {
  let service: ChecklistFlattenService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ChecklistFlattenService);
  });

  // Cenário: Schema recebido do catálogo já ordenado.
  // Objetivo: Garantir que o consumidor preserve a ordem de entrada dos grupos, sem reordenar nem mutar o schema.
  it('should preserve the input group order without mutating the source schema', () => {
    const originalFirstGroupId = MOCK_SCHEMA.groups[0].id;
    const rows = service.flatten(MOCK_SCHEMA, {}, MOCK_TEXTS);

    expect(MOCK_SCHEMA.groups[0].id).toBe(originalFirstGroupId);
    expect(rows.map((row) => row.itemId)).toEqual([
      'item_rope',
      'item_collar',
      'item_self_tie',
      'item_safeword',
      'item_aftercare',
      'item_allergies',
    ]);
  });

  // Cenário: textos com groupOrders (bondage 1, safety 2) e schema entregue como safety, bondage.
  // Objetivo: as linhas saem na ordem do idioma, sem mutar o schema.
  it('should order groups by texts.groupOrders when the language defines orderLanguage', () => {
    const originalOrder = MOCK_SCHEMA.groups.map((group) => group.id);

    const rows = service.flatten(
      MOCK_SCHEMA,
      {},
      {
        ...MOCK_TEXTS,
        groupOrders: { grp_bondage: 1, grp_safety: 2 },
      },
    );

    const groupSequence = [...new Set(rows.map((row) => row.groupId))];
    expect(groupSequence).toEqual(['grp_bondage', 'grp_safety']);
    expect(MOCK_SCHEMA.groups.map((group) => group.id)).toEqual(originalOrder);
  });

  // Cenário: catálogo da Edição Completa (3 perguntas) e catálogo da Mínima (1 pergunta) das fixtures.
  // Objetivo: a exportação lista as perguntas da edição do catálogo recebido; a Mínima não ganha as da Completa (RC-34).
  it('should flatten only the questions of the received edition catalog', () => {
    const complete = service.flatten(buildCompleteEditionSchema(), {}, MOCK_TEXTS);
    const minimal = service.flatten(buildMinimalEditionSchema(), {}, MOCK_TEXTS);

    expect(complete.map((row) => row.itemId)).toEqual([
      EDITION_SHARED_ITEM_ID,
      EDITION_COMPLETE_ONLY_ITEM_ID,
      EDITION_COMPLETE_ONLY_CHOICE_ID,
    ]);
    expect(minimal.map((row) => row.itemId)).toEqual([EDITION_SHARED_ITEM_ID]);
  });

  it('should resolve dual-role and single-role scale_matrix items with colors and notAnsweredLabel', () => {
    const answers: Readonly<Record<string, ItemResponseValue>> = {
      item_rope: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Favorite,
      },
      item_collar: { primaryScale: ChecklistScaleLevelType.Curious },
      item_self_tie: { primaryScale: ChecklistScaleLevelType.HardLimit },
    };

    const rows = service.flatten(MOCK_SCHEMA, answers, MOCK_TEXTS);
    const rope = rows.find((r) => r.itemId === 'item_rope');
    const collar = rows.find((r) => r.itemId === 'item_collar');
    const selfTie = rows.find((r) => r.itemId === 'item_self_tie');

    expect(rope).toEqual({
      groupId: 'grp_bondage',
      groupTitle: 'Bondage',
      itemId: 'item_rope',
      itemLabel: 'Rope Bondage',
      isDualRole: true,
      primaryRoleLabel: 'Giving',
      secondaryRoleLabel: 'Receiving',
      primaryValueLabel: 'Enjoy',
      secondaryValueLabel: 'Favorite',
      primaryColor: '#388E3C',
      secondaryColor: '#7B1FA2',
      selectedOptionsLabels: [],
      customNote: '',
    });

    expect(collar).toEqual({
      groupId: 'grp_bondage',
      groupTitle: 'Bondage',
      itemId: 'item_collar',
      itemLabel: 'Collar Protocol',
      isDualRole: true,
      primaryRoleLabel: 'Dominant',
      secondaryRoleLabel: 'Submissive',
      primaryValueLabel: 'Curious',
      secondaryValueLabel: 'Not answered',
      primaryColor: '#FBC02D',
      selectedOptionsLabels: [],
      customNote: '',
    });

    expect(selfTie).toEqual({
      groupId: 'grp_bondage',
      groupTitle: 'Bondage',
      itemId: 'item_self_tie',
      itemLabel: 'Self-tying',
      isDualRole: false,
      primaryRoleLabel: 'General',
      primaryValueLabel: 'Hard Limit',
      primaryColor: '#D32F2F',
      selectedOptionsLabels: [],
      customNote: '',
    });
  });

  it('should resolve single_choice, multiple_choice with __other__, and restricted_text items', () => {
    const answers: Readonly<Record<string, ItemResponseValue>> = {
      item_safeword: { selectedOption: OTHER_OPTION_VALUE, otherText: 'Hand squeeze' },
      item_aftercare: {
        selectedOptions: ['opt_cuddle', OTHER_OPTION_VALUE],
        otherText: 'Warm tea',
      },
      item_allergies: { customText: 'No latex gloves' },
    };

    const rows = service.flatten(MOCK_SCHEMA, answers, MOCK_TEXTS);
    const safeword = rows.find((r) => r.itemId === 'item_safeword');
    const aftercare = rows.find((r) => r.itemId === 'item_aftercare');
    const allergies = rows.find((r) => r.itemId === 'item_allergies');

    expect(safeword).toEqual({
      groupId: 'grp_safety',
      groupTitle: 'Safety & Health',
      itemId: 'item_safeword',
      itemLabel: 'Safeword System',
      isDualRole: false,
      primaryRoleLabel: 'General',
      primaryValueLabel: 'Other: Hand squeeze',
      selectedOptionsLabels: ['Other'],
      customNote: 'Hand squeeze',
    });

    expect(aftercare).toEqual({
      groupId: 'grp_safety',
      groupTitle: 'Safety & Health',
      itemId: 'item_aftercare',
      itemLabel: 'Aftercare',
      isDualRole: false,
      primaryRoleLabel: 'General',
      primaryValueLabel: 'Cuddling, Other: Warm tea',
      selectedOptionsLabels: ['Cuddling', 'Other'],
      customNote: 'Warm tea',
    });

    expect(allergies).toEqual({
      groupId: 'grp_safety',
      groupTitle: 'Safety & Health',
      itemId: 'item_allergies',
      itemLabel: 'Allergies',
      isDualRole: false,
      primaryRoleLabel: 'General',
      primaryValueLabel: 'No latex gloves',
      selectedOptionsLabels: [],
      customNote: 'No latex gloves',
    });
  });

  it('should mark unanswered and whitespace-only text items with texts.notAnsweredLabel', () => {
    const answers: Readonly<Record<string, ItemResponseValue>> = {
      item_safeword: { selectedOption: 'opt_traffic' },
      item_allergies: { customText: '   ' },
    };

    const rows = service.flatten(MOCK_SCHEMA, answers, MOCK_TEXTS);
    const safeword = rows.find((r) => r.itemId === 'item_safeword');
    const aftercare = rows.find((r) => r.itemId === 'item_aftercare');
    const allergies = rows.find((r) => r.itemId === 'item_allergies');

    expect(safeword?.selectedOptionsLabels).toEqual(['Traffic Light']);
    expect(safeword?.customNote).toBe('');
    expect(aftercare?.primaryValueLabel).toBe('Not answered');
    expect(aftercare?.selectedOptionsLabels).toEqual([]);
    expect(allergies?.primaryValueLabel).toBe('Not answered');
    expect(allergies?.customNote).toBe('');
  });

  // Cenário: respostas pré-preenchidas do perfil, revisadas e sem status.
  // Objetivo: a exportação trata a pré-preenchida como resposta normal e a marca visual não entra nas linhas.
  it('should export prefilled answers exactly like regular answers without any badge text', () => {
    const plain: Readonly<Record<string, ItemResponseValue>> = {
      item_safeword: { selectedOption: 'opt_traffic' },
      item_allergies: { customText: 'No latex gloves' },
    };
    const prefilled: Readonly<Record<string, ItemResponseValue>> = {
      item_safeword: {
        selectedOption: 'opt_traffic',
        reviewStatus: ChecklistReviewStatusType.Prefilled,
        origin: ChecklistItemOriginType.Base,
      },
      item_allergies: {
        customText: 'No latex gloves',
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      },
    };

    const plainRows = service.flatten(MOCK_SCHEMA, plain, MOCK_TEXTS);
    const prefilledRows = service.flatten(MOCK_SCHEMA, prefilled, MOCK_TEXTS);

    expect(prefilledRows).toEqual(plainRows);
    expect(JSON.stringify(prefilledRows).toLowerCase()).not.toContain('prefilled');
  });
});
