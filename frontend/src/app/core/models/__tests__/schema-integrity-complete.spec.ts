import rawMinimal from '../../../../assets/schemas/checklist-v1.json';
import rawComplete from '../../../../assets/schemas/checklist-v1-complete.json';
import { loadLocaleBundle, SUPPORTED_I18N_LOCALES } from '../../testing/i18n-bundles.fixtures';
import { ChecklistQuestionType } from '../enums';

interface OptionView {
  readonly id: string;
  readonly optionUid: string;
  readonly questionUid: string;
  readonly order: number;
}

interface ItemView {
  readonly id: string;
  readonly questionUid: string;
  readonly groupUid: string;
  readonly groupId: string;
  readonly type: ChecklistQuestionType;
  readonly order: number;
  readonly origin: number;
  readonly profileEligible: boolean;
  readonly participantRoles: readonly number[];
  readonly options?: readonly OptionView[];
}

interface GroupView {
  readonly id: string;
  readonly groupUid: string;
  readonly order: number;
  readonly origin: number;
  readonly participantRoles: readonly number[];
  readonly items: readonly ItemView[];
}

interface CatalogView {
  readonly schemaVersion: string;
  readonly supersedes: readonly string[];
  readonly versionType: number;
  readonly groups: readonly GroupView[];
}

const MINIMAL = rawMinimal as unknown as CatalogView;
const COMPLETE = rawComplete as unknown as CatalogView;

/** Grupos novos da Completa (lote 1) que têm pergunta; `grp_attraction_fantasy` só entra no lote 2. */
const NEW_GROUP_IDS = [
  'grp_sexual_acts',
  'grp_roleplay_scenes',
  'grp_body_fluids',
  'grp_group_exhibition',
];

/** Perguntas elegíveis ao perfil na Mínima: as seis aprovadas. */
const MINIMAL_PROFILE_ELIGIBLE_IDS = [
  'item_aftercare_preferences',
  'item_bondage_materials',
  'item_impact_tools',
  'item_medical_allergies',
  'item_psychological_triggers',
  'item_safeword_system',
];
/** Perguntas elegíveis ao perfil na Completa: as seis da Mínima mais a nova de escolha única. */
const COMPLETE_PROFILE_ELIGIBLE_IDS = [
  ...MINIMAL_PROFILE_ELIGIBLE_IDS,
  'item_safer_sex_barriers',
].sort();

function allItems(catalog: CatalogView): ItemView[] {
  return catalog.groups.flatMap((group) => [...group.items]);
}

describe('Complete checklist catalog integrity (checklist-v1-complete.json)', () => {
  // Cenário: raiz do arquivo da Completa.
  // Objetivo: versionType 1 só na raiz (nunca por pergunta), com o mesmo schema e supersedes da Mínima.
  it('should declare versionType Complete (1) only at the root, with the same schema as Minimal', () => {
    expect(COMPLETE.versionType).toBe(1);
    expect(MINIMAL.versionType).toBe(0);
    expect(COMPLETE.schemaVersion).toBe(MINIMAL.schemaVersion);
    expect(COMPLETE.supersedes).toEqual(MINIMAL.supersedes);
    for (const item of allItems(COMPLETE)) {
      expect(Object.hasOwn(item, 'versionType')).toBe(false);
    }
  });

  // Cenário: contagens dos dois arquivos.
  // Objetivo: Mínima com 9/51 e Completa com 13/88 (51 + 37 do lote 1); nada de grupo vazio.
  it('should hold 51 minimal questions and 88 complete ones, with no empty group', () => {
    expect(MINIMAL.groups).toHaveLength(9);
    expect(allItems(MINIMAL)).toHaveLength(51);
    expect(COMPLETE.groups).toHaveLength(13);
    expect(allItems(COMPLETE)).toHaveLength(88);
    for (const group of COMPLETE.groups) {
      expect(group.items.length).toBeGreaterThan(0);
    }
    expect(COMPLETE.groups.map((g) => g.id)).toEqual(expect.arrayContaining(NEW_GROUP_IDS));
    expect(COMPLETE.groups.map((g) => g.id)).not.toContain('grp_attraction_fantasy');
  });

  // Cenário: tudo o que a Completa herda da Mínima.
  // Objetivo: UID, id, tipo, opções e demais campos idênticos; só o order do grupo pode divergir (Q6).
  it('should keep every minimal group, question and option identical in the complete catalog', () => {
    const completeGroups = new Map(COMPLETE.groups.map((g) => [g.id, g]));
    for (const group of MINIMAL.groups) {
      const twin = completeGroups.get(group.id);
      expect(twin).toBeDefined();
      const { items: minimalItems, order: _minimalOrder, ...minimalFields } = group;
      const { items: completeItems, order: _completeOrder, ...completeFields } = twin as GroupView;
      expect(completeFields).toEqual(minimalFields);
      expect(completeItems.slice(0, minimalItems.length)).toEqual(minimalItems);
    }
  });

  // Cenário: perguntas novas do lote 1 depois das atuais, em cada grupo.
  // Objetivo: order contínuo, origin 0, papéis completos (0 a 10), tipo escala (exceto a única de escolha) e perfil elegível só na única de escolha.
  it('should append the 37 new questions after the current ones with the expected defaults', () => {
    const minimalIds = new Set(allItems(MINIMAL).map((item) => item.id));
    const added = allItems(COMPLETE).filter((item) => !minimalIds.has(item.id));

    expect(added).toHaveLength(37);
    for (const group of COMPLETE.groups) {
      expect(group.items.map((item) => item.order)).toEqual(group.items.map((_, i) => i + 1));
    }
    for (const item of added) {
      expect(item.origin).toBe(0);
      expect(item.profileEligible).toBe(item.id === 'item_safer_sex_barriers');
      expect(item.participantRoles).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }
    const choice = added.filter((item) => item.type !== ChecklistQuestionType.ScaleMatrix);
    expect(choice.map((item) => item.id)).toEqual(['item_safer_sex_barriers']);
    expect(choice[0].options).toHaveLength(4);
    expect(
      allItems(COMPLETE)
        .filter((item) => item.profileEligible)
        .map((item) => item.id)
        .sort(),
    ).toEqual(COMPLETE_PROFILE_ELIGIBLE_IDS);
  });

  // Cenário: elegibilidade ao perfil por edição.
  // Objetivo: 6 elegíveis na Mínima e 7 na Completa; a sétima é de escolha única (nunca múltipla escolha nem escala).
  it('should keep 6 profile eligible questions in the minimal and 7 in the complete edition', () => {
    const minimalEligible = allItems(MINIMAL).filter((item) => item.profileEligible);
    const completeEligible = allItems(COMPLETE).filter((item) => item.profileEligible);
    const minimalIds = new Set(allItems(MINIMAL).map((item) => item.id));
    const added = completeEligible.filter((item) => !minimalIds.has(item.id));

    expect(minimalEligible.map((item) => item.id).sort()).toEqual(MINIMAL_PROFILE_ELIGIBLE_IDS);
    expect(completeEligible).toHaveLength(7);
    expect(added.map((item) => item.type)).toEqual([ChecklistQuestionType.SingleChoice]);
  });

  // Cenário: order dos grupos da Completa (tabela Q6 do plano).
  // Objetivo: únicos, com a lacuna do grupo ainda não incluído (5), e múltipla escolha primeiro (1 e 2).
  it('should follow the Q6 group order table, accepting the gap of the group not included yet', () => {
    const orderById = Object.fromEntries(COMPLETE.groups.map((g) => [g.id, g.order]));

    expect(orderById).toEqual({
      grp_safety_health: 1,
      grp_preferred_materials_tools: 2,
      grp_affection_general: 3,
      grp_sexual_acts: 4,
      grp_bondage_restraint: 6,
      grp_roleplay_scenes: 7,
      grp_domination_power: 8,
      grp_body_fluids: 9,
      grp_group_exhibition: 10,
      grp_impact_play: 11,
      grp_breath_edge: 12,
      grp_sensation_pain: 13,
      grp_roleplay_gear: 14,
    });
    expect(COMPLETE.groups.map((g) => g.order)).toEqual(
      [...COMPLETE.groups.map((g) => g.order)].sort((a, b) => a - b),
    );
  });

  // Cenário: UIDs do arquivo da Completa.
  // Objetivo: nenhum UID repetido e todos os vínculos pai e filho coerentes.
  it('should have unique uids and consistent parent links', () => {
    const uids: string[] = [];
    for (const group of COMPLETE.groups) {
      uids.push(group.groupUid);
      for (const item of group.items) {
        expect(item.groupUid).toBe(group.groupUid);
        expect(item.groupId).toBe(group.id);
        uids.push(item.questionUid);
        for (const option of item.options ?? []) {
          expect(option.questionUid).toBe(item.questionUid);
          uids.push(option.optionUid);
        }
      }
    }

    expect(uids).toHaveLength(136);
    expect(new Set(uids).size).toBe(uids.length);
  });

  // Cenário: textos dos 3 idiomas.
  // Objetivo: todo grupo, pergunta e opção da Completa tem texto nos 3 idiomas; os grupos novos têm orderLanguage.
  it.each(SUPPORTED_I18N_LOCALES)('should translate the whole complete catalog in %s', (lang) => {
    const { dict } = loadLocaleBundle(lang);

    for (const group of COMPLETE.groups) {
      expect(dict.groups[group.id]?.title.trim().length ?? 0).toBeGreaterThan(0);
      expect(dict.groups[group.id]?.description.trim().length ?? 0).toBeGreaterThan(0);
      for (const item of group.items) {
        expect(dict.items[item.id]?.label.trim().length ?? 0).toBeGreaterThan(0);
        expect(dict.items[item.id]?.tooltip.trim().length ?? 0).toBeGreaterThan(0);
        for (const option of item.options ?? []) {
          expect(dict.options[option.id]?.trim().length ?? 0).toBeGreaterThan(0);
        }
      }
    }
    for (const id of NEW_GROUP_IDS) {
      expect(dict.groups[id]?.orderLanguage).toEqual(expect.any(Number));
    }
  });
});
