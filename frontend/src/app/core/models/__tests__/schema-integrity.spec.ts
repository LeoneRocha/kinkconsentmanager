import * as fs from 'node:fs';
import * as path from 'node:path';
import rawSchema from '../../../../assets/schemas/checklist-v1.json';
import { DEFAULT_TRANSLATE_RESOURCE_SOURCES } from '../../services/composite-translate.loader';
import {
  I18N_ROOT_DIR,
  loadLocaleBundle,
  resolveModularI18nPath,
  SUPPORTED_I18N_LOCALES,
} from '../../testing/i18n-bundles.fixtures';
import {
  ALL_PARTICIPANT_ROLES,
  ChecklistSchema,
  ChoiceOptionDefinition,
} from '../checklist-schema.model';
import { isChecklistIconName } from '../checklist-icon.model';
import { resolveOrderedChoiceOptions } from '../checklist-options.helpers';
import {
  ChecklistItemOriginType,
  ChecklistParticipantRoleType,
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  participantRoleToLegacyKey,
  rolePairToLegacyKey,
  scaleLevelToLegacyKey,
} from '../enums';

const VALID_SCALE_IDS: readonly ChecklistScaleLevelType[] = [
  ChecklistScaleLevelType.NotApplicable,
  ChecklistScaleLevelType.HardLimit,
  ChecklistScaleLevelType.SoftLimit,
  ChecklistScaleLevelType.Curious,
  ChecklistScaleLevelType.Enjoy,
  ChecklistScaleLevelType.Favorite,
];

const VALID_QUESTION_TYPES: readonly ChecklistQuestionType[] = [
  ChecklistQuestionType.ScaleMatrix,
  ChecklistQuestionType.SingleChoice,
  ChecklistQuestionType.MultipleChoice,
  ChecklistQuestionType.RestrictedText,
];

const VALID_ROLE_PAIR_IDS: readonly ChecklistRolePairType[] = [
  ChecklistRolePairType.GivingReceiving,
  ChecklistRolePairType.DominantSubmissive,
  ChecklistRolePairType.SelfPartner,
  ChecklistRolePairType.General,
];

const DUAL_ROLE_PAIR_IDS: readonly ChecklistRolePairType[] = [
  ChecklistRolePairType.GivingReceiving,
  ChecklistRolePairType.DominantSubmissive,
  ChecklistRolePairType.SelfPartner,
];

const REQUIRED_UI_KEYS: readonly string[] = [
  'title',
  'subtitle',
  'languageLabel',
  'accordionMode',
  'fullMode',
  'quickFillButton',
  'searchPlaceholder',
  'clearAll',
  'clearConfirmTitle',
  'clearConfirmMessage',
  'confirmYes',
  'confirmNo',
  'nextCategory',
  'finishAndExport',
  'noResults',
  'loadingError',
  'retry',
  'progressLabel',
  'otherOptionLabel',
  'otherOptionPlaceholder',
  'charactersRemaining',
  'notAnswered',
  'tooltipHint',
  'navChecklist',
  'navExport',
  'quickFillTitle',
  'quickFillPrev',
  'quickFillNext',
  'quickFillClearKey',
  'quickFillShortcutHint',
  'quickFillEmpty',
  'quickFillClose',
  'quickFillSingleRole',
  'quickFillAnswered',
  'quickFillPending',
  'quickFillChange',
  'quickFillAnswer',
  'quickFillSameAnswer',
  'quickFillClear',
  'quickFillRoleMissing',
  'quickFillDualHint',
  'quickFillDualHintWithoutSame',
  'exportTitle',
  'exportSubtitle',
  'backToChecklist',
  'downloadPng',
  'downloadPdf',
  'exportJson',
  'importJson',
  'exportCsv',
  'schemaVersionLabel',
  'generatedAtLabel',
  'exportSuccess',
  'exportError',
  'importSuccess',
  'importErrorInvalidJson',
  'importErrorIncompatibleVersion',
  'previewHeading',
  'roleHeader',
  'valueHeader',
  'notesHeader',
];

const GUID_V4 = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const GROUP_UID_REGEX = new RegExp(`^group_${GUID_V4}$`);
const QUESTION_UID_REGEX = new RegExp(`^question_${GUID_V4}$`);
const OPTION_UID_REGEX = new RegExp(`^option_${GUID_V4}$`);
const ALLOWED_OPTION_KEYS: readonly string[] = [
  'id',
  'languageStringKey',
  'optionUid',
  'order',
  'questionUid',
  'value',
];
const PROFILE_ELIGIBLE_QUESTION_IDS: readonly string[] = [
  'item_aftercare_preferences',
  'item_bondage_materials',
  'item_impact_tools',
  'item_medical_allergies',
  'item_psychological_triggers',
  'item_safeword_system',
];

/** Visão do catálogo 2.0 só para o teste; os modelos TS oficiais chegam no Bloco 3. */
interface CatalogOptionView {
  readonly id: string;
  readonly optionUid: string;
  readonly questionUid: string;
  readonly languageStringKey: string;
  readonly order: number;
}

interface CatalogItemView {
  readonly id: string;
  readonly questionUid: string;
  readonly groupUid: string;
  readonly languageStringKey: string;
  readonly order: number;
  readonly origin: ChecklistItemOriginType;
  readonly profileEligible: boolean;
  readonly options?: readonly CatalogOptionView[];
}

interface CatalogGroupView {
  readonly id: string;
  readonly groupUid: string;
  readonly languageStringKey: string;
  readonly order: number;
  readonly origin: ChecklistItemOriginType;
  readonly items: readonly CatalogItemView[];
}

interface CatalogView {
  readonly schemaVersion: string;
  readonly supersedes: readonly string[];
  readonly groups: readonly CatalogGroupView[];
}

const SCHEMA_VERSION_REGEX = /^\d+\.\d+(?:\.\d+)?$/;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const ICON_CLASS_REGEX = /^fa-(?:solid|regular|brands) fa-[a-z0-9-]+$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function collectKeyPaths(
  node: unknown,
  prefix = '',
): { readonly paths: string[]; readonly emptyLeaves: string[] } {
  if (typeof node === 'string') {
    const emptyLeaves = node.trim().length === 0 ? [prefix] : [];
    return { paths: [prefix], emptyLeaves };
  }

  if (typeof node === 'number' && /^groups\.[^.]+\.orderLanguage$/.test(prefix)) {
    // Único valor numérico aceito nos arquivos de idioma: a ordem do grupo (inteiro positivo).
    if (!Number.isInteger(node) || node < 1) {
      throw new Error(`Invalid orderLanguage at "${prefix}": expected a positive integer`);
    }
    return { paths: [prefix], emptyLeaves: [] };
  }

  if (!isPlainObject(node)) {
    throw new Error(`Unexpected non-object, non-string translation node at "${prefix}"`);
  }

  const paths: string[] = [];
  const emptyLeaves: string[] = [];

  for (const key of Object.keys(node)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    const childResult = collectKeyPaths(node[key], fullPath);
    paths.push(...childResult.paths);
    emptyLeaves.push(...childResult.emptyLeaves);
  }

  return {
    paths: paths.sort(),
    emptyLeaves,
  };
}

describe('Checklist Schema & i18n Integrity', () => {
  const schema = rawSchema as unknown as ChecklistSchema;
  const catalog = rawSchema as unknown as CatalogView;
  const localeBundles = SUPPORTED_I18N_LOCALES.map((lang) => loadLocaleBundle(lang));
  const baseline = localeBundles[0];

  it('should declare versionType Minimal (0) once at the catalog root and never per question', () => {
    // Cenário: checklist-v1.json é o catálogo da versão Mínima; cada versão tem o seu próprio arquivo.
    // Objetivo: o campo existe só na raiz (0 é valor válido) e nenhuma pergunta o repete.
    const rootVersionType = (rawSchema as unknown as { versionType?: unknown }).versionType;
    const items = schema.groups.flatMap((group) => group.items);

    expect(rootVersionType).toBe(0);
    expect(items).toHaveLength(51);
    expect(items.some((item) => Object.hasOwn(item, 'versionType'))).toBe(false);
  });

  it('should validate checklist-v1.json conforms to ChecklistSchema structure and major.minor version', () => {
    expect(typeof schema.schemaVersion).toBe('string');
    expect(schema.schemaVersion).toMatch(SCHEMA_VERSION_REGEX);
    expect(schema.schemaVersion).toBe('3.1');
    expect(catalog.supersedes).toEqual(['1.0.0', '1.1.0', '2.0', '3.0']);

    expect(Array.isArray(schema.participantRoles)).toBe(true);
    expect(schema.participantRoles).toEqual(ALL_PARTICIPANT_ROLES);

    expect(Array.isArray(schema.scales)).toBe(true);
    expect(schema.scales).toHaveLength(6);

    const scaleIds = schema.scales.map((scale) => scale.id);
    const scaleOrders = schema.scales.map((scale) => scale.order);

    expect(new Set(scaleIds).size).toBe(6);
    expect(scaleIds).toEqual(VALID_SCALE_IDS);
    expect(scaleOrders).toEqual([1, 2, 3, 4, 5, 6]);

    for (const scale of schema.scales) {
      expect(scale.color).toMatch(HEX_COLOR_REGEX);
      expect(scale.contrastColor).toMatch(HEX_COLOR_REGEX);
      expect(scale.icon).toMatch(ICON_CLASS_REGEX);
      expect(String(scale.value ?? '').trim().length).toBeGreaterThan(0);
      expect(Object.keys(scale).sort()).toEqual([
        'color',
        'contrastColor',
        'icon',
        'id',
        'order',
        'value',
      ]);
    }

    expect(Array.isArray(schema.groups)).toBe(true);
    expect(schema.groups).toHaveLength(9);

    const groupIds = schema.groups.map((group) => group.id);
    const groupOrders = schema.groups.map((group) => group.order);

    expect(new Set(groupIds).size).toBe(9);
    expect(groupOrders).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    for (const group of schema.groups) {
      expect(group.id).toMatch(/^grp_[a-z0-9_]+$/);
      expect(typeof group.defaultDualRole).toBe('boolean');
      expect(VALID_ROLE_PAIR_IDS).toContain(group.rolePairId);
      expect(Array.isArray(group.participantRoles)).toBe(true);
      expect(group.participantRoles?.length ?? 0).toBeGreaterThan(0);
      expect(new Set(group.participantRoles).size).toBe(group.participantRoles?.length);
      for (const roleId of group.participantRoles ?? []) {
        expect(ALL_PARTICIPANT_ROLES).toContain(roleId);
      }
      expect(Array.isArray(group.items)).toBe(true);
      expect(group.items.length).toBeGreaterThan(0);

      // Verify schema contains no hardcoded human-readable text properties
      expect(Object.keys(group).sort()).toEqual([
        'defaultDualRole',
        'groupUid',
        'icons',
        'id',
        'items',
        'languageStringKey',
        'order',
        'orderGroup',
        'origin',
        'participantRoles',
        'rolePairId',
      ]);
    }
  });

  // Cenário: ícones declarados pelos grupos do arquivo.
  // Objetivo: só nomes conhecidos.
  it('should declare only known icon names in the groups', () => {
    const names = schema.groups.flatMap((group) => Object.values(group.icons ?? {}));

    expect(names.length).toBeGreaterThan(0);
    expect(names.every(isChecklistIconName)).toBe(true);
  });

  it('should ensure every item has valid QuestionType, unique ID, groupId, participantRoles, and required properties', () => {
    const allowedItemKeys = new Set([
      'questionUid',
      'groupUid',
      'languageStringKey',
      'order',
      'origin',
      'profileEligible',
      'id',
      'groupId',
      'participantRoles',
      'type',
      'dualRole',
      'rolePairId',
      'scaleRef',
      'scales',
      'options',
      'allowOtherOption',
      'maxLength',
      'icons',
    ]);

    const seenItemIds = new Set<string>();
    const seenOptionIds = new Set<string>();
    const observedQuestionTypes = new Set<ChecklistQuestionType>();

    for (const group of schema.groups) {
      for (const item of group.items) {
        expect(item.id).toMatch(/^item_[a-z0-9_]+$/);
        expect(seenItemIds.has(item.id)).toBe(false);
        seenItemIds.add(item.id);
        expect(item.groupId).toBe(group.id);
        expect(Array.isArray(item.participantRoles)).toBe(true);
        expect(item.participantRoles?.length ?? 0).toBeGreaterThan(0);
        expect(new Set(item.participantRoles).size).toBe(item.participantRoles?.length);
        for (const roleId of item.participantRoles ?? []) {
          expect(ALL_PARTICIPANT_ROLES).toContain(roleId as ChecklistParticipantRoleType);
        }

        expect(VALID_QUESTION_TYPES).toContain(item.type);
        observedQuestionTypes.add(item.type);

        for (const key of Object.keys(item)) {
          expect(allowedItemKeys.has(key)).toBe(true);
        }
        expect(Object.values(item.icons ?? {}).every(isChecklistIconName)).toBe(true);

        if (item.dualRole !== undefined) {
          expect(typeof item.dualRole).toBe('boolean');
        }

        if (item.rolePairId !== undefined) {
          expect(VALID_ROLE_PAIR_IDS).toContain(item.rolePairId);
        }

        if (item.allowOtherOption !== undefined) {
          expect(typeof item.allowOtherOption).toBe('boolean');
        }

        if (
          item.type === ChecklistQuestionType.SingleChoice ||
          item.type === ChecklistQuestionType.MultipleChoice
        ) {
          expect(Array.isArray(item.options)).toBe(true);
          expect(item.options?.length ?? 0).toBeGreaterThan(0);

          const itemOptionIds = new Set<string>();
          const itemOptionValues = new Set<string>();
          const optionOrders: number[] = [];

          for (const rawOption of item.options ?? []) {
            expect(typeof rawOption).toBe('object');
            const option = rawOption as ChoiceOptionDefinition;
            expect(option.id).toMatch(/^opt_[a-z0-9_]+$/);
            expect(Object.keys(option).sort()).toEqual(ALLOWED_OPTION_KEYS);
            expect(option.value.trim().length).toBeGreaterThan(0);
            expect(typeof option.order).toBe('number');
            expect(itemOptionIds.has(option.id)).toBe(false);
            expect(itemOptionValues.has(option.value)).toBe(false);
            expect(seenOptionIds.has(option.id)).toBe(false);

            itemOptionIds.add(option.id);
            itemOptionValues.add(option.value);
            seenOptionIds.add(option.id);
            optionOrders.push(option.order);
          }

          expect(optionOrders).toEqual(optionOrders.map((_, index) => index + 1));
        }

        if (item.type === ChecklistQuestionType.RestrictedText) {
          expect(typeof item.maxLength).toBe('number');
          expect(item.maxLength).toBeGreaterThan(0);
        }
      }
    }

    // A Mínima não tem mais escolha única; os outros três tipos aparecem em checklist-v1.json.
    for (const questionType of VALID_QUESTION_TYPES) {
      expect(observedQuestionTypes.has(questionType)).toBe(
        questionType !== ChecklistQuestionType.SingleChoice,
      );
    }

    const safetyGroup = schema.groups.find((g) => g.id === 'grp_safety_health');
    expect(safetyGroup).toBeDefined();
    expect(safetyGroup?.rolePairId).toBe(ChecklistRolePairType.General);
    expect(safetyGroup?.defaultDualRole).toBe(false);
    expect(
      safetyGroup?.items.some(
        (item) =>
          item.id === 'item_safeword_system' &&
          item.type === ChecklistQuestionType.MultipleChoice &&
          item.allowOtherOption === true,
      ),
    ).toBe(true);
    expect(
      safetyGroup?.items.some(
        (item) =>
          item.type === ChecklistQuestionType.MultipleChoice && item.allowOtherOption === true,
      ),
    ).toBe(true);
    expect(
      safetyGroup?.items.some(
        (item) => item.type === ChecklistQuestionType.RestrictedText && item.maxLength === 300,
      ),
    ).toBe(true);

    const preferencesGroup = schema.groups.find((g) => g.id === 'grp_preferred_materials_tools');
    expect(preferencesGroup?.order).toBe(2);
    expect(preferencesGroup?.defaultDualRole).toBe(false);
    expect(preferencesGroup?.items.map((item) => item.id)).toEqual([
      'item_bondage_materials',
      'item_impact_tools',
    ]);
    for (const item of preferencesGroup?.items ?? []) {
      expect(item.type).toBe(ChecklistQuestionType.MultipleChoice);
      expect(item.dualRole).toBe(false);
      expect(item.allowOtherOption).toBe(true);
    }
  });

  // Cenário: Catálogo 2.0 com UIDs, languageStringKey, order, origin e profileEligible.
  // Objetivo: Garantir formato e unicidade global dos UIDs, vínculo com o pai e ordem única por pai.
  it('should enforce UID format, global uniqueness, parent links, order, origin and profileEligible', () => {
    const allUids: string[] = [];
    const eligibleIds: string[] = [];
    const groupOrders = catalog.groups.map((group) => group.order);
    expect(new Set(groupOrders).size).toBe(groupOrders.length);

    for (const group of catalog.groups) {
      expect(group.groupUid).toMatch(GROUP_UID_REGEX);
      expect(group.origin).toBe(ChecklistItemOriginType.Base);
      expect(group.languageStringKey).toBe(group.id);
      allUids.push(group.groupUid);

      const questionOrders = group.items.map((item) => item.order);
      expect(questionOrders).toEqual(group.items.map((_, index) => index + 1));
      expect(new Set(questionOrders).size).toBe(questionOrders.length);

      for (const item of group.items) {
        expect(item.questionUid).toMatch(QUESTION_UID_REGEX);
        expect(item.groupUid).toBe(group.groupUid);
        expect(item.origin).toBe(ChecklistItemOriginType.Base);
        expect(item.languageStringKey).toBe(item.id);
        expect(typeof item.profileEligible).toBe('boolean');
        allUids.push(item.questionUid);
        if (item.profileEligible) {
          eligibleIds.push(item.id);
        }

        const optionOrders = (item.options ?? []).map((option) => option.order);
        expect(new Set(optionOrders).size).toBe(optionOrders.length);

        for (const option of item.options ?? []) {
          expect(option.optionUid).toMatch(OPTION_UID_REGEX);
          expect(option.questionUid).toBe(item.questionUid);
          expect(option.languageStringKey).toBe(option.id);
          allUids.push(option.optionUid);
        }
      }
    }

    expect(allUids).toHaveLength(91);
    expect(new Set(allUids).size).toBe(allUids.length);
    expect([...eligibleIds].sort()).toEqual(PROFILE_ELIGIBLE_QUESTION_IDS);
  });

  // Cenário: Etapa 2 acrescentou 8 opções ao fim das listas de 3 perguntas atuais.
  // Objetivo: Garantir que as opções novas existem na pergunta certa, no fim da lista, com UID válido.
  it('should append the eight Stage 2 options at the end of the right questions with UID', () => {
    const expected: Record<string, string[]> = {
      item_aftercare_preferences: ['opt_ac_sleepover'],
      item_bondage_materials: ['opt_mat_nylon_rope', 'opt_mat_chains', 'opt_mat_padlocks'],
      item_impact_tools: [
        'opt_tool_single_tail_whip',
        'opt_tool_nine_tails',
        'opt_tool_dragon_tail',
        'opt_tool_club',
      ],
    };
    const items = catalog.groups.flatMap((group) => group.items);

    for (const [questionId, newIds] of Object.entries(expected)) {
      const options = items.find((item) => item.id === questionId)?.options ?? [];
      expect(options.slice(-newIds.length).map((option) => option.id)).toEqual(newIds);
      for (const option of options.slice(-newIds.length)) {
        expect(option.optionUid).toMatch(OPTION_UID_REGEX);
      }
    }
  });

  // Cenário: languageStringKey de grupo, pergunta e opção cruzado com os 3 idiomas.
  // Objetivo: Garantir que toda chave do catálogo tem texto não vazio em pt-BR, en-US e es-ES.
  it('should resolve every languageStringKey in all supported locales', () => {
    for (const { dict } of localeBundles) {
      for (const group of catalog.groups) {
        expect(dict.groups[group.languageStringKey]?.title.trim().length ?? 0).toBeGreaterThan(0);
        for (const item of group.items) {
          expect(dict.items[item.languageStringKey]?.label.trim().length ?? 0).toBeGreaterThan(0);
          for (const option of item.options ?? []) {
            expect(dict.options[option.languageStringKey]?.trim().length ?? 0).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('should guarantee 100% recursive key parity and non-empty strings across every supported locale, with groups in questions/groups/ and items/options in questions/', () => {
    const baselineStructure = collectKeyPaths(baseline.mergedUi);
    const baselineGroups = collectKeyPaths(baseline.groups);
    const baselineQuestions = collectKeyPaths(baseline.questions);

    for (const bundle of localeBundles) {
      expect(fs.existsSync(path.join(I18N_ROOT_DIR, `${bundle.lang}.json`))).toBe(false);

      const seenUiKeys = new Set<string>();
      for (let index = 0; index < DEFAULT_TRANSLATE_RESOURCE_SOURCES.length; index++) {
        const source = DEFAULT_TRANSLATE_RESOURCE_SOURCES[index];
        const filePath = resolveModularI18nPath(source.prefix, source.suffix, bundle.lang);
        expect(fs.existsSync(filePath)).toBe(true);

        const localeModule = bundle.modules[index];
        expect('groups' in localeModule).toBe(false);
        expect('items' in localeModule).toBe(false);
        expect('options' in localeModule).toBe(false);

        const moduleStructure = collectKeyPaths(localeModule);
        expect(moduleStructure.paths).toEqual(collectKeyPaths(baseline.modules[index]).paths);
        expect(moduleStructure.emptyLeaves).toEqual([]);

        const ui = (localeModule['ui'] as Record<string, unknown> | undefined) ?? {};
        for (const key of Object.keys(ui)) {
          expect(seenUiKeys.has(key)).toBe(false);
          seenUiKeys.add(key);
        }
      }

      expect(Object.keys(bundle.groups)).toEqual(['groups']);
      expect(Object.keys(bundle.questions)).toEqual(['items', 'options']);

      const uiStructure = collectKeyPaths(bundle.mergedUi);
      const groupsStructure = collectKeyPaths(bundle.groups);
      const questionsStructure = collectKeyPaths(bundle.questions);
      expect(uiStructure.paths).toEqual(baselineStructure.paths);
      expect(uiStructure.emptyLeaves).toEqual([]);
      expect(groupsStructure.paths).toEqual(baselineGroups.paths);
      expect(groupsStructure.emptyLeaves).toEqual([]);
      expect(questionsStructure.paths).toEqual(baselineQuestions.paths);
      expect(questionsStructure.emptyLeaves).toEqual([]);

      for (const uiKey of REQUIRED_UI_KEYS) {
        expect(bundle.dict.ui[uiKey]?.trim().length ?? 0).toBeGreaterThan(0);
      }
    }
  });

  // Cenário: orderLanguage dos grupos em cada idioma (decisão do PO de 22/12/2026).
  // Objetivo: os grupos de múltipla escolha ficam em 1 e 2 e os de escala seguem a ordem alfabética do título no idioma.
  it('should keep orderLanguage unique, with choice groups first and scale groups in alphabetical title order per locale', () => {
    const choiceGroupIds = ['grp_safety_health', 'grp_preferred_materials_tools'];

    for (const { lang, dict } of localeBundles) {
      const withOrder = Object.entries(dict.groups).filter(
        ([, entry]) => entry.orderLanguage !== undefined,
      );
      expect(withOrder.length).toBeGreaterThan(0);

      const orders = withOrder.map(([, entry]) => entry.orderLanguage as number);
      expect(new Set(orders).size).toBe(orders.length);
      for (const order of orders) {
        expect(Number.isInteger(order)).toBe(true);
        expect(order).toBeGreaterThanOrEqual(1);
      }

      const orderOf = (groupId: string): number | undefined => dict.groups[groupId]?.orderLanguage;
      expect(orderOf('grp_safety_health')).toBe(1);
      expect(orderOf('grp_preferred_materials_tools')).toBe(2);

      const scaleGroups = withOrder
        .filter(([groupId]) => !choiceGroupIds.includes(groupId))
        .sort((a, b) => (a[1].orderLanguage as number) - (b[1].orderLanguage as number));
      const titles = scaleGroups.map(([, entry]) => entry.title);
      const alphabetical = [...titles].sort((a, b) => a.localeCompare(b, lang));
      expect(titles).toEqual(alphabetical);
      for (const [, entry] of scaleGroups) {
        expect(entry.orderLanguage as number).toBeGreaterThan(2);
      }
    }
  });

  it('should verify every scale, rolePairId, group, item, and option ID in checklist-v1.json exists in every supported locale', () => {
    for (const { dict } of localeBundles) {
      for (const scale of schema.scales) {
        expect(dict.scales[scaleLevelToLegacyKey(scale.id)]?.trim().length ?? 0).toBeGreaterThan(0);
      }

      for (const participantRoleId of ALL_PARTICIPANT_ROLES) {
        expect(
          dict.participantRoles[participantRoleToLegacyKey(participantRoleId)]?.trim().length ?? 0,
        ).toBeGreaterThan(0);
      }

      for (const rolePairId of VALID_ROLE_PAIR_IDS) {
        const roleEntry = dict.roles[rolePairToLegacyKey(rolePairId)];
        expect(roleEntry).toBeDefined();
        expect(roleEntry?.primary.trim().length ?? 0).toBeGreaterThan(0);

        if (DUAL_ROLE_PAIR_IDS.includes(rolePairId)) {
          expect(roleEntry?.secondary?.trim().length ?? 0).toBeGreaterThan(0);
          expect(roleEntry?.primaryPhrase?.trim().length ?? 0).toBeGreaterThan(0);
          expect(roleEntry?.secondaryPhrase?.trim().length ?? 0).toBeGreaterThan(0);
        }
      }

      for (const group of schema.groups) {
        const groupEntry = dict.groups[group.id];
        expect(groupEntry).toBeDefined();
        expect(groupEntry?.title.trim().length ?? 0).toBeGreaterThan(0);
        expect(groupEntry?.description.trim().length ?? 0).toBeGreaterThan(0);

        for (const item of group.items) {
          const itemEntry = dict.items[item.id];
          expect(itemEntry).toBeDefined();
          expect(itemEntry?.label.trim().length ?? 0).toBeGreaterThan(0);
          expect(itemEntry?.tooltip.trim().length ?? 0).toBeGreaterThan(0);

          if (group.id === 'grp_breath_edge') {
            expect(itemEntry?.tooltip).toContain('RACK');
          }

          for (const option of resolveOrderedChoiceOptions(item.options)) {
            expect(dict.options[option.id]?.trim().length ?? 0).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});
