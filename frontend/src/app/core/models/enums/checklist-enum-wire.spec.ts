import { ChecklistItemOriginType } from './checklist-item-origin-type';
import { ChecklistParticipantRoleType } from './checklist-participant-role-type';
import { ChecklistQuestionType } from './checklist-question-type';
import { ChecklistReviewStatusType } from './checklist-review-status-type';
import { ChecklistRolePairType } from './checklist-role-pair-type';
import { ChecklistScaleLevelType } from './checklist-scale-level-type';
import {
  originToLegacyKey,
  parseOrigin,
  parseParticipantRole,
  parseQuestionType,
  parseReviewStatus,
  parseRolePair,
  parseScaleLevel,
  participantRoleToLegacyKey,
  questionTypeToLegacyKey,
  reviewStatusToLegacyKey,
  rolePairToLegacyKey,
  scaleLevelToLegacyKey,
} from './checklist-enum-wire';

interface EnumCase {
  readonly name: string;
  readonly parse: (raw: unknown) => number | null;
  readonly toLegacy: (value: never) => string;
  readonly members: readonly (readonly [number, string])[];
}

const CASES: readonly EnumCase[] = [
  {
    name: 'QuestionType',
    parse: parseQuestionType,
    toLegacy: questionTypeToLegacyKey as (value: never) => string,
    members: [
      [ChecklistQuestionType.SingleChoice, 'single_choice'],
      [ChecklistQuestionType.MultipleChoice, 'multiple_choice'],
      [ChecklistQuestionType.RestrictedText, 'restricted_text'],
      [ChecklistQuestionType.ScaleMatrix, 'scale_matrix'],
    ],
  },
  {
    name: 'Origin',
    parse: parseOrigin,
    toLegacy: originToLegacyKey as (value: never) => string,
    members: [
      [ChecklistItemOriginType.Base, 'base'],
      [ChecklistItemOriginType.Custom, 'custom'],
    ],
  },
  {
    name: 'RolePair',
    parse: parseRolePair,
    toLegacy: rolePairToLegacyKey as (value: never) => string,
    members: [
      [ChecklistRolePairType.General, 'general'],
      [ChecklistRolePairType.GivingReceiving, 'giving_receiving'],
      [ChecklistRolePairType.DominantSubmissive, 'dominant_submissive'],
      [ChecklistRolePairType.SelfPartner, 'self_partner'],
    ],
  },
  {
    name: 'ParticipantRole',
    parse: parseParticipantRole,
    toLegacy: participantRoleToLegacyKey as (value: never) => string,
    members: [
      [ChecklistParticipantRoleType.Top, 'top'],
      [ChecklistParticipantRoleType.Bottom, 'bottom'],
      [ChecklistParticipantRoleType.Switch, 'switch'],
      [ChecklistParticipantRoleType.Dominant, 'dominant'],
      [ChecklistParticipantRoleType.Submissive, 'submissive'],
      [ChecklistParticipantRoleType.Sadist, 'sadist'],
      [ChecklistParticipantRoleType.Masochist, 'masochist'],
      [ChecklistParticipantRoleType.Fetishist, 'fetishist'],
      [ChecklistParticipantRoleType.Rigger, 'rigger'],
      [ChecklistParticipantRoleType.Bunny, 'bunny'],
      [ChecklistParticipantRoleType.Other, 'other'],
    ],
  },
  {
    name: 'ScaleLevel',
    parse: parseScaleLevel,
    toLegacy: scaleLevelToLegacyKey as (value: never) => string,
    members: [
      [ChecklistScaleLevelType.NotApplicable, 'not_applicable'],
      [ChecklistScaleLevelType.HardLimit, 'hard_limit'],
      [ChecklistScaleLevelType.SoftLimit, 'soft_limit'],
      [ChecklistScaleLevelType.Curious, 'curious'],
      [ChecklistScaleLevelType.Enjoy, 'enjoy'],
      [ChecklistScaleLevelType.Favorite, 'favorite'],
    ],
  },
  {
    name: 'ReviewStatus',
    parse: parseReviewStatus,
    toLegacy: reviewStatusToLegacyKey as (value: never) => string,
    members: [
      [ChecklistReviewStatusType.Prefilled, 'prefilled'],
      [ChecklistReviewStatusType.Reviewed, 'reviewed'],
    ],
  },
];

describe('checklist-enum-wire', () => {
  describe.each(CASES)('$name', ({ parse, toLegacy, members }) => {
    it('should round-trip every member through number, legacy string and legacy key', () => {
      // Cenário: todos os membros do enum lidos como número e como string legada.
      // Objetivo: ida e volta idêntica, inclusive o membro de valor 0.
      for (const [value, legacy] of members) {
        // Act
        const fromNumber = parse(value);
        const fromString = parse(legacy);
        const key = toLegacy(value as never);

        // Assert
        expect(fromNumber).toBe(value);
        expect(fromString).toBe(value);
        expect(key).toBe(legacy);
      }
    });

    it('should accept zero as a valid value, never as absence', () => {
      // Cenário: número 0 e a string legada do membro 0.
      // Objetivo: devolver 0 (e não null), provando que não há checagem falsy.
      // Act
      const result = parse(0);
      const resultFromString = parse(members[0][1]);

      // Assert
      expect(result).toBe(0);
      expect(resultFromString).toBe(0);
    });

    it.each([99, -1, 1.5, Number.NaN, '99', 'unknown_value', '', 'ENJOY'])(
      'should return null for the unmapped value %p',
      (raw) => {
        // Cenário: número fora do mapa, não inteiro ou string desconhecida.
        // Objetivo: não mapeado vira null.
        // Act
        const result = parse(raw);

        // Assert
        expect(result).toBeNull();
      },
    );

    it.each([null, undefined, true, false, {}, [], [0], () => 0])(
      'should return null for the unexpected type %p',
      (raw) => {
        // Cenário: null, undefined, booleano, objeto, array ou função.
        // Objetivo: tipo inesperado vira null sem lançar.
        // Act
        const result = parse(raw);

        // Assert
        expect(result).toBeNull();
      },
    );

    it('should not resolve prototype properties as legacy strings', () => {
      // Cenário: strings que existem no protótipo de objetos.
      // Objetivo: não mapear `constructor` nem `toString`.
      // Act
      const results = [parse('constructor'), parse('toString'), parse('__proto__')];

      // Assert
      expect(results).toEqual([null, null, null]);
    });
  });
});
