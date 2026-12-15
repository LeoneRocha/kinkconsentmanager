import { ChecklistItemOrigin } from './checklist-item-origin';
import { ChecklistParticipantRole } from './checklist-participant-role';
import { ChecklistQuestionType } from './checklist-question-type';
import { ChecklistReviewStatus } from './checklist-review-status';
import { ChecklistRolePair } from './checklist-role-pair';
import { ChecklistScaleLevel } from './checklist-scale-level';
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
      [ChecklistItemOrigin.Base, 'base'],
      [ChecklistItemOrigin.Custom, 'custom'],
    ],
  },
  {
    name: 'RolePair',
    parse: parseRolePair,
    toLegacy: rolePairToLegacyKey as (value: never) => string,
    members: [
      [ChecklistRolePair.General, 'general'],
      [ChecklistRolePair.GivingReceiving, 'giving_receiving'],
      [ChecklistRolePair.DominantSubmissive, 'dominant_submissive'],
      [ChecklistRolePair.SelfPartner, 'self_partner'],
    ],
  },
  {
    name: 'ParticipantRole',
    parse: parseParticipantRole,
    toLegacy: participantRoleToLegacyKey as (value: never) => string,
    members: [
      [ChecklistParticipantRole.Top, 'top'],
      [ChecklistParticipantRole.Bottom, 'bottom'],
      [ChecklistParticipantRole.Switch, 'switch'],
      [ChecklistParticipantRole.Dominant, 'dominant'],
      [ChecklistParticipantRole.Submissive, 'submissive'],
      [ChecklistParticipantRole.Sadist, 'sadist'],
      [ChecklistParticipantRole.Masochist, 'masochist'],
      [ChecklistParticipantRole.Fetishist, 'fetishist'],
      [ChecklistParticipantRole.Rigger, 'rigger'],
      [ChecklistParticipantRole.Bunny, 'bunny'],
      [ChecklistParticipantRole.Other, 'other'],
    ],
  },
  {
    name: 'ScaleLevel',
    parse: parseScaleLevel,
    toLegacy: scaleLevelToLegacyKey as (value: never) => string,
    members: [
      [ChecklistScaleLevel.NotApplicable, 'not_applicable'],
      [ChecklistScaleLevel.HardLimit, 'hard_limit'],
      [ChecklistScaleLevel.SoftLimit, 'soft_limit'],
      [ChecklistScaleLevel.Curious, 'curious'],
      [ChecklistScaleLevel.Enjoy, 'enjoy'],
      [ChecklistScaleLevel.Favorite, 'favorite'],
    ],
  },
  {
    name: 'ReviewStatus',
    parse: parseReviewStatus,
    toLegacy: reviewStatusToLegacyKey as (value: never) => string,
    members: [
      [ChecklistReviewStatus.Prefilled, 'prefilled'],
      [ChecklistReviewStatus.Reviewed, 'reviewed'],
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
