import rawMinimal from '../../../../assets/schemas/checklist-v1.json';
import rawComplete from '../../../../assets/schemas/checklist-v1-complete.json';
import { loadLocaleBundle, SUPPORTED_I18N_LOCALES } from '../../testing/i18n-bundles.fixtures';
import { ChecklistQuestionType, ChecklistScaleLevelType } from '../enums';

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

import { normalizeChecklistCatalog } from '../../services/checklist-catalog.service';
import { sortGroupsForLanguage } from '../../utils/group-order.helpers';
import { LEGACY_SCALE_CHOICE_MAP } from '../../utils/checklist-answer-sanitizer';
/** Grupos novos da Completa: os 4 do lote 1 e `grp_attraction_fantasy` (lote 2). */
const NEW_GROUP_IDS = [
  'grp_sexual_acts',
  'grp_roleplay_scenes',
  'grp_body_fluids',
  'grp_group_exhibition',
  'grp_attraction_fantasy',
];

/** Perguntas de escolha única da Completa que eram de escala (lista única da conversão). */
const CONVERTED_IDS = [...LEGACY_SCALE_CHOICE_MAP.keys()];

/** Trio das perguntas de atração e fantasia, na ordem aprovada. */
function attractionOptionIds(prefix: string): readonly string[] {
  return [`${prefix}_no_appeal`, `${prefix}_curious`, `${prefix}_appeals`];
}

/** Opções aprovadas pelo PO, na ordem de exibição (da mais protetora para a mais aberta). */
const APPROVED_OPTION_IDS: Readonly<Record<string, readonly string[]>> = {
  item_photos_videos: [
    'opt_pv_no',
    'opt_pv_private_no_face',
    'opt_pv_private_face_agreed',
    'opt_pv_agreed',
    'opt_pv_maybe_talk',
  ],
  item_visible_marks: ['opt_vm_none', 'opt_vm_covered_only', 'opt_vm_agreed', 'opt_vm_maybe_talk'],
  item_real_names: [
    'opt_rn_nickname_only',
    'opt_rn_first_name',
    'opt_rn_agreed',
    'opt_rn_maybe_talk',
  ],
  item_attraction_older_partners: attractionOptionIds('opt_aop'),
  item_attraction_amputees: attractionOptionIds('opt_aam'),
  item_fantasy_creatures: attractionOptionIds('opt_fcr'),
  item_fantasy_transformation: attractionOptionIds('opt_ftr'),
  item_fantasy_futanari: attractionOptionIds('opt_ffu'),
  item_fantasy_vore: attractionOptionIds('opt_fvo'),
};

/** Perguntas novas (Completa) que não são de escala: as de Sim/Não/Talvez, `item_safer_sex_barriers` e as 4 do lote 2. */
const NEW_NON_SCALE_IDS = [
  'item_attraction_body_features',
  'item_attraction_body_types',
  'item_attraction_hair',
  'item_bondage_duration',
  'item_safer_sex_barriers',
  ...CONVERTED_IDS,
].sort();

/** Perguntas de múltipla escolha do lote 2 (grupo de atração): com outra opção e fora do perfil. */
const LOT2_MULTIPLE_CHOICE_IDS = [
  'item_attraction_body_types',
  'item_attraction_body_features',
  'item_attraction_hair',
];

/** Perguntas por grupo na Completa: Mínima + lote 1 + lote 2 (186 no total). */
const COMPLETE_QUESTIONS_PER_GROUP: Readonly<Record<string, number>> = {
  grp_safety_health: 9,
  grp_preferred_materials_tools: 2,
  grp_affection_general: 14,
  grp_sexual_acts: 15,
  grp_attraction_fantasy: 9,
  grp_bondage_restraint: 17,
  grp_roleplay_scenes: 14,
  grp_domination_power: 23,
  grp_body_fluids: 9,
  grp_group_exhibition: 8,
  grp_impact_play: 13,
  grp_breath_edge: 13,
  grp_sensation_pain: 19,
  grp_roleplay_gear: 21,
};

/** Grupos na ordem de `orderLanguage` de cada idioma (tabela do plano, Etapa 3): múltipla escolha primeiro, depois ordem alfabética do título. */
const GROUPS_BY_ORDER_LANGUAGE: Readonly<Record<string, readonly string[]>> = {
  'pt-BR': [
    'grp_safety_health',
    'grp_preferred_materials_tools',
    'grp_affection_general',
    'grp_sexual_acts',
    'grp_attraction_fantasy',
    'grp_bondage_restraint',
    'grp_roleplay_scenes',
    'grp_domination_power',
    'grp_body_fluids',
    'grp_group_exhibition',
    'grp_impact_play',
    'grp_breath_edge',
    'grp_sensation_pain',
    'grp_roleplay_gear',
  ],
  'en-US': [
    'grp_safety_health',
    'grp_preferred_materials_tools',
    'grp_affection_general',
    'grp_body_fluids',
    'grp_bondage_restraint',
    'grp_domination_power',
    'grp_breath_edge',
    'grp_roleplay_gear',
    'grp_group_exhibition',
    'grp_impact_play',
    'grp_attraction_fantasy',
    'grp_roleplay_scenes',
    'grp_sensation_pain',
    'grp_sexual_acts',
  ],
  'es-ES': [
    'grp_safety_health',
    'grp_preferred_materials_tools',
    'grp_sexual_acts',
    'grp_affection_general',
    'grp_attraction_fantasy',
    'grp_bondage_restraint',
    'grp_domination_power',
    'grp_roleplay_scenes',
    'grp_body_fluids',
    'grp_group_exhibition',
    'grp_impact_play',
    'grp_breath_edge',
    'grp_sensation_pain',
    'grp_roleplay_gear',
  ],
};

/** Perguntas elegíveis ao perfil na Mínima: as seis aprovadas. */
const MINIMAL_PROFILE_ELIGIBLE_IDS = [
  'item_aftercare_preferences',
  'item_bondage_materials',
  'item_impact_tools',
  'item_medical_allergies',
  'item_psychological_triggers',
  'item_safeword_system',
];
/** Perguntas elegíveis ao perfil na Completa: as seis da Mínima mais as onze novas de escolha. */
const COMPLETE_PROFILE_ELIGIBLE_IDS = [
  ...MINIMAL_PROFILE_ELIGIBLE_IDS,
  'item_safer_sex_barriers',
  'item_bondage_duration',
  ...CONVERTED_IDS,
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
  // Objetivo: Mínima com 9/51 e Completa com 14/186 (51 + 37 do lote 1 + 98 do lote 2); nada de grupo vazio.
  it('should hold 51 minimal questions and 186 complete ones, with no empty group', () => {
    expect(MINIMAL.groups).toHaveLength(9);
    expect(allItems(MINIMAL)).toHaveLength(51);
    expect(COMPLETE.groups).toHaveLength(14);
    expect(allItems(COMPLETE)).toHaveLength(186);
    for (const group of COMPLETE.groups) {
      expect(group.items.length).toBeGreaterThan(0);
    }
    expect(COMPLETE.groups.map((g) => g.id)).toEqual(expect.arrayContaining(NEW_GROUP_IDS));
    expect(Object.fromEntries(COMPLETE.groups.map((g) => [g.id, g.items.length]))).toEqual(
      COMPLETE_QUESTIONS_PER_GROUP,
    );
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

  // Cenário: perguntas novas (lotes 1 e 2) depois das atuais, em cada grupo.
  // Objetivo: order contínuo, origin 0, papéis completos (0 a 10), tipo escala (exceto as 14 de escolha) e perfil elegível só em 11 delas.
  it('should append the 135 new questions after the current ones with the expected defaults', () => {
    const minimalIds = new Set(allItems(MINIMAL).map((item) => item.id));
    const added = allItems(COMPLETE).filter((item) => !minimalIds.has(item.id));

    expect(added).toHaveLength(135);
    for (const group of COMPLETE.groups) {
      expect(group.items.map((item) => item.order)).toEqual(group.items.map((_, i) => i + 1));
    }
    for (const item of added) {
      expect(item.origin).toBe(0);
      expect(item.profileEligible).toBe(COMPLETE_PROFILE_ELIGIBLE_IDS.includes(item.id));
      expect(item.participantRoles).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }
    const choice = added.filter((item) => item.type !== ChecklistQuestionType.ScaleMatrix);
    expect(choice.map((item) => item.id).sort()).toEqual(NEW_NON_SCALE_IDS);
    expect(choice.find((item) => item.id === 'item_safer_sex_barriers')?.options).toHaveLength(4);
    expect(
      allItems(COMPLETE)
        .filter((item) => item.profileEligible)
        .map((item) => item.id)
        .sort(),
    ).toEqual(COMPLETE_PROFILE_ELIGIBLE_IDS);
  });

  // Cenário: elegibilidade ao perfil por edição.
  // Objetivo: 6 elegíveis na Mínima e 17 na Completa; das 11 novas, só "Proteção e saúde sexual" é múltipla escolha; as outras são escolha única (nunca escala).
  it('should keep 6 profile eligible questions in the minimal and 17 in the complete edition', () => {
    const minimalEligible = allItems(MINIMAL).filter((item) => item.profileEligible);
    const completeEligible = allItems(COMPLETE).filter((item) => item.profileEligible);
    const minimalIds = new Set(allItems(MINIMAL).map((item) => item.id));
    const added = completeEligible.filter((item) => !minimalIds.has(item.id));

    expect(minimalEligible.map((item) => item.id).sort()).toEqual(MINIMAL_PROFILE_ELIGIBLE_IDS);
    expect(completeEligible).toHaveLength(17);
    expect(added).toHaveLength(11);
    expect(
      added
        .filter((item) => item.type !== ChecklistQuestionType.SingleChoice)
        .map((item) => [item.id, item.type]),
    ).toEqual([['item_safer_sex_barriers', ChecklistQuestionType.MultipleChoice]]);
  });

  // Cenário: perguntas do lote 2 que não são de escala.
  // Objetivo: o grupo de atração tem 3 de múltipla escolha (outra opção de até 120 caracteres, fora do perfil) e 6 de escolha única; a duração da contenção é escolha única elegível ao perfil.
  it('should add the lot 2 attraction multiple choice questions and the single choice duration', () => {
    const attraction = COMPLETE.groups.find((g) => g.id === 'grp_attraction_fantasy');
    const duration = allItems(COMPLETE).find((item) => item.id === 'item_bondage_duration');
    const multiple = (attraction?.items ?? []).filter(
      (item) => item.type === ChecklistQuestionType.MultipleChoice,
    ) as readonly (ItemView & { allowOtherOption?: boolean; maxLength?: number })[];
    const single = (attraction?.items ?? []).filter(
      (item) => item.type === ChecklistQuestionType.SingleChoice,
    );

    expect(multiple.map((item) => item.id)).toEqual(LOT2_MULTIPLE_CHOICE_IDS);
    for (const item of multiple) {
      expect(item.allowOtherOption).toBe(true);
      expect(item.maxLength).toBe(120);
      expect(item.profileEligible).toBe(false);
      expect(item.options?.length ?? 0).toBeGreaterThan(0);
    }
    expect(single).toHaveLength(6);
    expect(duration?.type).toBe(ChecklistQuestionType.SingleChoice);
    expect(duration?.profileEligible).toBe(true);
    expect(duration?.options).toHaveLength(3);
  });

  // Cenário: nove perguntas (segurança, atração e fantasia) que eram de escala.
  // Objetivo: escolha única com os conjuntos aprovados, na ordem aprovada, elegíveis ao perfil.
  it('should declare the converted questions with the approved single choice options', () => {
    const items = new Map(allItems(COMPLETE).map((item) => [item.id, item]));

    expect(Object.keys(APPROVED_OPTION_IDS).sort()).toEqual([...CONVERTED_IDS].sort());
    for (const [id, approved] of Object.entries(APPROVED_OPTION_IDS)) {
      const item = items.get(id);
      expect(item?.type).toBe(ChecklistQuestionType.SingleChoice);
      expect(item?.profileEligible).toBe(true);
      expect(item?.options?.map((option) => (option as { id?: string }).id)).toEqual(approved);
    }
  });

  // Cenário: "Tempo máximo de contenção" movida de Bondage e Contenção para Segurança, Saúde e Aftercare.
  // Objetivo: está só no grupo de segurança, no fim dele, com os vínculos do grupo novo e os UIDs congelados.
  it('should hold the bondage duration question at the end of the safety group', () => {
    const groupsWithDuration = COMPLETE.groups.filter((group) =>
      group.items.some((item) => item.id === 'item_bondage_duration'),
    );
    const safety = groupsWithDuration[0];
    const duration = safety.items.at(-1);

    expect(groupsWithDuration.map((group) => group.id)).toEqual(['grp_safety_health']);
    expect(duration?.id).toBe('item_bondage_duration');
    expect(duration?.groupUid).toBe(safety.groupUid);
    expect(duration?.groupId).toBe(safety.id);
    expect(duration?.questionUid).toBe('question_5a5df55a-f1bd-48cf-a1b8-066da6773867');
  });

  // Cenário: order dos grupos da Completa (tabela Q6 do plano).
  // Objetivo: únicos, de 1 a 14 sem lacuna (o grupo de atração é o 5), e múltipla escolha primeiro (1 e 2).
  it('should follow the Q6 group order table, with the attraction group at position 5', () => {
    const orderById = Object.fromEntries(COMPLETE.groups.map((g) => [g.id, g.order]));

    expect(orderById).toEqual({
      grp_safety_health: 1,
      grp_preferred_materials_tools: 2,
      grp_affection_general: 3,
      grp_sexual_acts: 4,
      grp_attraction_fantasy: 5,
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

    expect(uids).toHaveLength(291);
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

  // Cenário: orderLanguage dos 14 grupos da Completa em cada idioma.
  // Objetivo: a ordem bate com a tabela do plano (valores únicos de 1 a 14), com o grupo de atração em 5 (pt-BR), 11 (en-US) e 5 (es-ES).
  it.each(SUPPORTED_I18N_LOCALES)(
    'should define the planned orderLanguage of every group in %s',
    (lang) => {
      const { dict } = loadLocaleBundle(lang);
      const ordered = COMPLETE.groups
        .map((group) => ({ id: group.id, order: dict.groups[group.id]?.orderLanguage ?? 0 }))
        .sort((a, b) => a.order - b.order);

      expect(ordered.map((entry) => entry.id)).toEqual(GROUPS_BY_ORDER_LANGUAGE[lang]);
      expect(ordered.map((entry) => entry.order)).toEqual(
        Array.from({ length: 14 }, (_, index) => index + 1),
      );
      expect(dict.groups['grp_attraction_fantasy']?.orderLanguage).toBe(lang === 'en-US' ? 11 : 5);
    },
  );

  // Cenário: Mínima e Completa reais, com o orderLanguage de cada idioma.
  // Objetivo: nenhum grupo de escala fica entre os de escolha; "Atração física e fantasia" é o terceiro da Completa.
  it.each(SUPPORTED_I18N_LOCALES)(
    'should show every choice group before the scales in %s',
    (lang) => {
      const { dict } = loadLocaleBundle(lang);
      const orders = Object.fromEntries(
        Object.entries(dict.groups).map(([id, group]) => [id, group.orderLanguage ?? 0]),
      );
      const choiceGroups = ['grp_safety_health', 'grp_preferred_materials_tools'];

      const [minimal, complete] = [rawMinimal, rawComplete].map((raw) => {
        const schema = normalizeChecklistCatalog(raw);
        return sortGroupsForLanguage(schema.groups, schema.versionType, orders);
      });

      expect(minimal.map((group) => group.orderGroup)).toEqual([0, 0, 1, 1, 1, 1, 1, 1, 1]);
      expect(minimal.slice(0, 2).map((group) => group.id)).toEqual(choiceGroups);
      expect(complete.slice(0, 3).map((group) => group.id)).toEqual([
        ...choiceGroups,
        'grp_attraction_fantasy',
      ]);
      const isScale = (type: number) => type === ChecklistQuestionType.ScaleMatrix;
      expect(
        complete.slice(0, 3).flatMap((group) => group.items.filter((item) => isScale(item.type))),
      ).toEqual([]);
      expect(
        complete.slice(3).flatMap((group) => group.items.filter((item) => !isScale(item.type))),
      ).toEqual([]);
    },
  );
});
