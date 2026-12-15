import { ItemDefinition, OTHER_OPTION_VALUE } from '../../../core/models';
import { buildItem, fixtureUid } from '../../../core/testing/checklist-schema.fixtures';
import {
  answersToDefaults,
  canonicalizeChecklistDefaults,
  ChecklistDefaultsKeyResolver,
  defaultsToAnswers,
} from './profile-checklist-defaults.helpers';
import { ChecklistQuestionType } from '../../../core/models/enums';

const SINGLE = buildItem({
  id: 'item_single',
  type: ChecklistQuestionType.SingleChoice,
  profileEligible: true,
  allowOtherOption: true,
  maxLength: 120,
  options: ['opt_a', 'opt_b'],
});
const MULTI = buildItem({
  id: 'item_multi',
  type: ChecklistQuestionType.MultipleChoice,
  profileEligible: true,
  allowOtherOption: true,
  maxLength: 120,
  options: ['opt_c', 'opt_d'],
});
const TEXT = buildItem({
  id: 'item_text',
  type: ChecklistQuestionType.RestrictedText,
  profileEligible: true,
  maxLength: 300,
});
const NOT_ELIGIBLE = buildItem({
  id: 'item_other',
  type: ChecklistQuestionType.SingleChoice,
  options: ['opt_z'],
});
const ITEMS: readonly ItemDefinition[] = [SINGLE, MULTI, TEXT, NOT_ELIGIBLE];

const resolver: ChecklistDefaultsKeyResolver = {
  itemByKey: (key) => ITEMS.find((item) => item.questionUid === key || item.id === key) ?? null,
  optionUid: (questionUid, key) =>
    ITEMS.find((item) => item.questionUid === questionUid)?.options?.find(
      (option) => option.id === key || option.optionUid === key,
    )?.optionUid ?? null,
  optionLegacyId: (questionUid, key) =>
    ITEMS.find((item) => item.questionUid === questionUid)?.options?.find(
      (option) => option.id === key || option.optionUid === key,
    )?.id ?? null,
};

describe('profile-checklist-defaults.helpers', () => {
  // Cenário: ida e volta entre estado interno (ID legado) e payload (UID).
  // Objetivo: o payload usa UIDs e a conversão de volta recupera o estado interno.
  it('should round-trip legacy answers through option UIDs', () => {
    const answers = {
      item_single: { selectedOption: 'opt_b' },
      item_multi: { selectedOptions: ['opt_d', OTHER_OPTION_VALUE], otherText: 'Jute' },
      item_text: { customText: 'Latex' },
    };

    const { defaults, hasIncompleteOther } = answersToDefaults(
      answers,
      [SINGLE, MULTI, TEXT],
      resolver,
    );

    expect(hasIncompleteOther).toBe(false);
    expect(defaults).toEqual({
      [SINGLE.questionUid]: { selectedOptionUid: fixtureUid('option', 'opt_b') },
      [MULTI.questionUid]: {
        selectedOptionUids: [fixtureUid('option', 'opt_d'), OTHER_OPTION_VALUE],
        otherText: 'Jute',
      },
      [TEXT.questionUid]: { customText: 'Latex' },
    });
    expect(defaultsToAnswers(defaults, resolver)).toEqual(answers);
  });

  // Cenário: defaults vindos do servidor com pergunta não elegível ou fora do catálogo.
  // Objetivo: ignorar o que o painel não renderiza.
  it('should ignore ineligible and unknown questions when reading defaults', () => {
    const answers = defaultsToAnswers(
      {
        [NOT_ELIGIBLE.questionUid]: { selectedOptionUid: fixtureUid('option', 'opt_z') },
        question_unknown: { customText: 'x' },
      },
      resolver,
    );

    expect(answers).toEqual({});
  });

  // Cenário: payload com uma pergunta sem resposta e outra só com espaços.
  // Objetivo: omitir respostas vazias do payload.
  it('should omit empty answers from the payload', () => {
    const { defaults } = answersToDefaults(
      { item_single: {}, item_text: { customText: '   ' }, item_multi: { selectedOptions: [] } },
      [SINGLE, MULTI, TEXT],
      resolver,
    );

    expect(defaults).toEqual({});
  });

  // Cenário: comparação baseline x formulário com ordem de chaves e campos nulos diferentes.
  // Objetivo: a forma canônica ignora ordem, nulos, questionUid redundante e espaços.
  it('should canonicalize defaults regardless of key order, nulls and redundant fields', () => {
    const left = canonicalizeChecklistDefaults({
      b: { selectedOptionUids: ['y', 'x'], otherText: null, questionUid: 'b' },
      a: { customText: ' hello ' },
    });
    const right = canonicalizeChecklistDefaults({
      a: { customText: 'hello', selectedOptionUid: null },
      b: { selectedOptionUids: ['x', 'y'] },
    });

    expect(left).toBe(right);
    expect(canonicalizeChecklistDefaults({})).toBe(canonicalizeChecklistDefaults(null));
    expect(canonicalizeChecklistDefaults({ a: { customText: '' } })).toBe(
      canonicalizeChecklistDefaults(undefined),
    );
    expect(left).not.toBe(canonicalizeChecklistDefaults({ a: { customText: 'other' } }));
  });
});
