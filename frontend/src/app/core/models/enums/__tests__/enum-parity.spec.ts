import * as fs from 'node:fs';
import * as path from 'node:path';
import { CHECKLIST_ICON_NAMES } from '../../checklist-icon.model';
import { ChecklistItemOriginType } from '../checklist-item-origin-type';
import { ChecklistOptOutType } from '../checklist-opt-out-type';
import { ChecklistOrderGroupType } from '../checklist-order-group-type';
import { ChecklistParticipantRoleType } from '../checklist-participant-role-type';
import { ChecklistQuestionType } from '../checklist-question-type';
import { ChecklistReviewStatusType } from '../checklist-review-status-type';
import { ChecklistRolePairType } from '../checklist-role-pair-type';
import { ChecklistScaleLevelType } from '../checklist-scale-level-type';
import { ChecklistVersionType } from '../checklist-version-type';
import { ChecklistViewModeType } from '../checklist-view-mode-type';
import {
  optOutToLegacyKey,
  originToLegacyKey,
  participantRoleToLegacyKey,
  questionTypeToLegacyKey,
  reviewStatusToLegacyKey,
  rolePairToLegacyKey,
  scaleLevelToLegacyKey,
} from '../checklist-enum-wire';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const enumMaps = require('../../../../../../scripts/checklist-enum-maps.mjs') as unknown;

const ENUMS_DIR = path.resolve(
  process.cwd(),
  '../backend/Core/KinkConsentManager.Core/Domain/Enums',
);

interface ParityCase {
  readonly csFile: string;
  readonly tsEnum: Record<string, string | number>;
  readonly toLegacy: (value: never) => string;
  readonly mapName: string;
}

const CASES: readonly ParityCase[] = [
  {
    csFile: 'ChecklistQuestionType.cs',
    tsEnum: ChecklistQuestionType,
    toLegacy: questionTypeToLegacyKey as (value: never) => string,
    mapName: 'QUESTION_TYPE_MAP',
  },
  {
    csFile: 'ChecklistItemOriginType.cs',
    tsEnum: ChecklistItemOriginType,
    toLegacy: originToLegacyKey as (value: never) => string,
    mapName: 'ORIGIN_MAP',
  },
  {
    csFile: 'ChecklistRolePairType.cs',
    tsEnum: ChecklistRolePairType,
    toLegacy: rolePairToLegacyKey as (value: never) => string,
    mapName: 'ROLE_PAIR_MAP',
  },
  {
    csFile: 'ChecklistParticipantRoleType.cs',
    tsEnum: ChecklistParticipantRoleType,
    toLegacy: participantRoleToLegacyKey as (value: never) => string,
    mapName: 'PARTICIPANT_ROLE_MAP',
  },
  {
    csFile: 'ChecklistScaleLevelType.cs',
    tsEnum: ChecklistScaleLevelType,
    toLegacy: scaleLevelToLegacyKey as (value: never) => string,
    mapName: 'SCALE_LEVEL_MAP',
  },
  {
    csFile: 'ChecklistReviewStatusType.cs',
    tsEnum: ChecklistReviewStatusType,
    toLegacy: reviewStatusToLegacyKey as (value: never) => string,
    mapName: 'REVIEW_STATUS_MAP',
  },
  {
    csFile: 'ChecklistOptOutType.cs',
    tsEnum: ChecklistOptOutType,
    toLegacy: optOutToLegacyKey as (value: never) => string,
    mapName: 'OPT_OUT_MAP',
  },
];

/** Extrai `Nome = valor` de um enum C# por regex (ignora comentários XML). */
function readCsMembers(file: string): Record<string, number> {
  const content = fs.readFileSync(path.join(ENUMS_DIR, file), 'utf8');
  const members: Record<string, number> = {};
  for (const match of content.matchAll(/^\s*([A-Z][A-Za-z]*)\s*=\s*(\d+)\s*,?\s*$/gm)) {
    members[match[1]] = Number(match[2]);
  }
  return members;
}

/** Membros numéricos de um enum TS (descarta o mapa reverso). */
function readTsMembers(tsEnum: Record<string, string | number>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(tsEnum).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number',
    ),
  );
}

describe('enum parity FE x BE', () => {
  describe.each(CASES)('$csFile', ({ csFile, tsEnum, toLegacy, mapName }) => {
    it('should have the same member names and numbers as the C# enum', () => {
      // Cenário: o arquivo .cs do backend lido por regex contra o enum TypeScript.
      // Objetivo: nomes e valores idênticos (inclusive o 0), sem membros a mais ou a menos.
      // Arrange
      const csMembers = readCsMembers(csFile);

      // Act
      const tsMembers = readTsMembers(tsEnum);

      // Assert
      expect(Object.keys(csMembers).length).toBeGreaterThan(0);
      expect(tsMembers).toEqual(csMembers);
    });

    it('should keep the script map (string -> number) equal to the wire helpers', () => {
      // Cenário: o mapa do script do catálogo contra os helpers `*ToLegacyKey` do frontend.
      // Objetivo: o script gera os mesmos números que o frontend e o backend leem.
      // Arrange
      const map = (enumMaps as Record<string, Record<string, number>>)[mapName];

      // Act
      const viaHelper = Object.fromEntries(
        Object.values(readTsMembers(tsEnum)).map((value) => [toLegacy(value as never), value]),
      );

      // Assert
      expect(map).toEqual(viaHelper);
    });
  });
});

describe('enum parity FE x BE (versionType, numeric only)', () => {
  it('should have the same member names and numbers as ChecklistVersionType.cs', () => {
    // Cenário: o enum de versão do checklist não tem string legada; só o contrato numérico congelado.
    // Objetivo: nomes e valores idênticos ao backend (Minimal 0, Complete 1, UserCustom 2, TemplateCustom 3, Simplified 4).
    // Arrange
    const csMembers = readCsMembers('ChecklistVersionType.cs');

    // Act
    const tsMembers = readTsMembers(ChecklistVersionType);

    // Assert
    expect(csMembers).toEqual({
      Minimal: 0,
      Complete: 1,
      UserCustom: 2,
      TemplateCustom: 3,
      Simplified: 4,
    });
    expect(tsMembers).toEqual(csMembers);
  });
});

describe('enum parity FE x BE (orderGroup, numeric only)', () => {
  it('should have the same member names and numbers as ChecklistOrderGroupType.cs and the script map', () => {
    // Cenário: o grupo de ordenação só existe como número no catálogo.
    // Objetivo: nomes e valores idênticos ao backend e ao script, inclusive o 0.
    // Arrange
    const csMembers = readCsMembers('ChecklistOrderGroupType.cs');
    const map = (enumMaps as Record<string, Record<string, number>>)['ORDER_GROUP_MAP'];

    // Act
    const tsMembers = readTsMembers(ChecklistOrderGroupType);

    // Assert
    expect(csMembers).toEqual({ MultipleChoice: 0, ScaleChoice: 1 });
    expect(tsMembers).toEqual(csMembers);
    expect(map).toEqual({ multiple_choice: 0, scale_choice: 1 });
  });
});

describe('icon names parity app x catalog script', () => {
  it('should accept in the script the same icon names as the app', () => {
    // Cenário: a lista de ícones do script do catálogo e a do app.
    // Objetivo: o script nunca aceita ou recusa um nome diferente do que a tela conhece.
    // Arrange / Act
    const { ICON_NAMES } = enumMaps as { ICON_NAMES: readonly string[] };

    // Assert
    expect([...ICON_NAMES]).toEqual([...CHECKLIST_ICON_NAMES]);
  });
});

describe('enum parity FE x BE (viewMode, numeric only)', () => {
  it('should have the same member names and numbers as ChecklistViewModeType.cs', () => {
    // Cenário: o enum do modo de preenchimento só existe como número no `answersJson`.
    // Objetivo: nomes e valores idênticos ao backend, inclusive o 0.
    // Arrange
    const csMembers = readCsMembers('ChecklistViewModeType.cs');

    // Act
    const tsMembers = readTsMembers(ChecklistViewModeType);

    // Assert
    expect(csMembers).toEqual({ Classic: 0, QuickFill: 1, Stepper: 2, Full: 3 });
    expect(tsMembers).toEqual(csMembers);
  });
});
