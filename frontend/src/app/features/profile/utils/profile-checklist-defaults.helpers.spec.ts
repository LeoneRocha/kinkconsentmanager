import { ItemDefinition, OTHER_OPTION_VALUE, ProfileChecklistDefault } from '../../../core/models';
import { SchemaKeyLookup } from '../../../core/services/answer-key-resolver.service';
import {
  buildGroup,
  buildItem,
  buildSchema,
  fixtureUid,
} from '../../../core/testing/checklist-schema.fixtures';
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

  // Cenário: padrão salvo quando a pergunta era de escolha única; ela agora é de múltipla escolha.
  // Objetivo: aparecer marcado no formulário e não contar como alteração por causa do formato.
  it('should read a legacy single default of a multiple choice question without marking a change', () => {
    const saved = {
      [MULTI.questionUid]: { selectedOptionUid: fixtureUid('option', 'opt_d') },
    };

    const answers = defaultsToAnswers(saved, resolver);
    const { defaults } = answersToDefaults(answers, [MULTI], resolver);

    expect(answers['item_multi']).toEqual({ selectedOptions: ['opt_d'] });
    expect(canonicalizeChecklistDefaults(defaults)).toBe(canonicalizeChecklistDefaults(saved));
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

  // Cenário: pergunta de escolha única que só existe no catálogo da Completa, lida por um `SchemaKeyLookup` dela
  // (sem depender do catálogo ativo).
  // Objetivo: converter UID <-> ID legado nos dois sentidos para a pergunta nova, mantendo o princípio do B5.
  it('should convert a complete-only single choice question through a schema lookup', () => {
    const lookup = new SchemaKeyLookup(
      buildSchema({
        groups: [
          buildGroup({
            id: 'grp_complete',
            items: [
              {
                id: 'item_complete_only',
                type: ChecklistQuestionType.SingleChoice,
                profileEligible: true,
                options: ['opt_p', 'opt_q'],
              },
            ],
          }),
        ],
      }),
    );
    const complete = lookup.itemByKey('item_complete_only')!;
    const optionUid = fixtureUid('option', 'opt_q');

    const answers = defaultsToAnswers(
      { [complete.questionUid]: { selectedOptionUid: optionUid } },
      lookup,
    );
    const draft = answersToDefaults(answers, [complete], lookup);

    expect(answers).toEqual({ item_complete_only: { selectedOption: 'opt_q' } });
    expect(draft).toEqual({
      defaults: { [complete.questionUid]: { selectedOptionUid: optionUid } },
      hasIncompleteOther: false,
    });
  });

  describe('reading saved defaults', () => {
    const uidC = fixtureUid('option', 'opt_c');
    const uidD = fixtureUid('option', 'opt_d');
    const read = (item: ItemDefinition, value: ProfileChecklistDefault) =>
      defaultsToAnswers({ [item.questionUid]: value }, { ...resolver, itemByKey: () => item })[
        item.id
      ];

    // Cenário: "Outro" permitido, sem texto salvo.
    // Objetivo: o texto volta vazio.
    it('should fall back to an empty other text', () => {
      expect(read(SINGLE, { selectedOptionUid: OTHER_OPTION_VALUE })).toEqual({
        selectedOption: OTHER_OPTION_VALUE,
        otherText: '',
      });
      expect(read(MULTI, { selectedOptionUids: [OTHER_OPTION_VALUE] })).toEqual({
        selectedOptions: [OTHER_OPTION_VALUE],
        otherText: '',
      });
    });

    // Cenário: pergunta que deixou de aceitar "Outro".
    // Objetivo: descartar "Outro".
    it('should drop "other" when the question does not allow it', () => {
      const value = { selectedOptionUids: [OTHER_OPTION_VALUE, uidC], otherText: 'x' };

      expect(
        read({ ...SINGLE, allowOtherOption: false }, { selectedOptionUid: OTHER_OPTION_VALUE }),
      ).toBeUndefined();
      expect(read({ ...MULTI, allowOtherOption: false }, value)).toEqual({
        selectedOptions: ['opt_c'],
      });
    });

    // Cenário: UIDs fora de ordem com um desconhecido no meio.
    // Objetivo: manter a ordem salva e descartar o desconhecido.
    it('should keep the saved order and drop unknown option UIDs', () => {
      expect(read(MULTI, { selectedOptionUids: [uidD, 'unknown', uidC] })).toEqual({
        selectedOptions: ['opt_d', 'opt_c'],
      });
    });

    // Cenário: valores sem nada aproveitável e tipo de pergunta desconhecido.
    // Objetivo: nenhuma resposta.
    it('should ignore values without a usable answer', () => {
      expect(read(SINGLE, { otherText: 'x' })).toBeUndefined();
      expect(read(SINGLE, { selectedOptionUid: 'unknown' })).toBeUndefined();
      expect(read(MULTI, {})).toBeUndefined();
      expect(read(MULTI, { selectedOptionUids: ['unknown'] })).toBeUndefined();
      expect(read(TEXT, { customText: '' })).toBeUndefined();
      expect(read(TEXT, {})).toBeUndefined();
      expect(
        read({ ...TEXT, type: 'unknown' as unknown as ChecklistQuestionType }, { customText: 'x' }),
      ).toBeUndefined();
    });
  });
});
