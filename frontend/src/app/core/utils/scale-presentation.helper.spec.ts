import { ChecklistSchema, ScaleOption } from '../models/checklist-schema.model';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../models/enums';
import {
  buildSkipPatch,
  isSkipped,
  resolvePresentedItemScales,
  resolveScalePresentation,
} from './scale-presentation.helper';

const SCALE = (level: ChecklistScaleLevelType, order: number): ScaleOption => ({
  id: level,
  value: level,
  order,
  color: '#000000',
  contrastColor: '#FFFFFF',
  icon: 'fa-solid fa-circle',
});

const SIX_SCALES: readonly ScaleOption[] = [
  SCALE(ChecklistScaleLevelType.NotApplicable, 1),
  SCALE(ChecklistScaleLevelType.HardLimit, 2),
  SCALE(ChecklistScaleLevelType.SoftLimit, 3),
  SCALE(ChecklistScaleLevelType.Curious, 4),
  SCALE(ChecklistScaleLevelType.Enjoy, 5),
  SCALE(ChecklistScaleLevelType.Favorite, 6),
];

const SIMPLIFIED_SCALES: readonly ScaleOption[] = [
  SCALE(ChecklistScaleLevelType.NotApplicable, 1),
  SCALE(ChecklistScaleLevelType.HardLimit, 2),
  SCALE(ChecklistScaleLevelType.Curious, 4),
  SCALE(ChecklistScaleLevelType.Enjoy, 5),
];

function schema(
  versionType: ChecklistVersionType,
  scales: readonly ScaleOption[],
): ChecklistSchema {
  return { schemaVersion: '3.1', versionType, scales, groups: [] };
}

describe('resolveScalePresentation', () => {
  // Cenário: catálogo da Simplificada com os níveis 0, 1, 3 e 4.
  // Objetivo: os botões são Não, Talvez e Sim; o 0 fica só no Pular.
  it('should keep skip off the buttons in the Simplified edition', () => {
    // Arrange
    const simplified = schema(ChecklistVersionType.Simplified, SIMPLIFIED_SCALES);

    // Act
    const presentation = resolveScalePresentation(simplified);

    // Assert
    expect(presentation.buttons.map((scale) => scale.value)).toEqual([
      ChecklistScaleLevelType.HardLimit,
      ChecklistScaleLevelType.Curious,
      ChecklistScaleLevelType.Enjoy,
    ]);
    expect(presentation.skip?.value).toBe(ChecklistScaleLevelType.NotApplicable);
  });

  // Cenário: edições Mínima e Completa com os seis níveis.
  // Objetivo: os seis botões atuais, sem o link Pular.
  it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Complete])(
    'should keep the six current levels without skip for edition %s',
    (versionType) => {
      // Arrange
      const current = schema(versionType, SIX_SCALES);

      // Act
      const presentation = resolveScalePresentation(current);

      // Assert
      expect(presentation.buttons.map((scale) => scale.value)).toEqual([
        ChecklistScaleLevelType.NotApplicable,
        ChecklistScaleLevelType.HardLimit,
        ChecklistScaleLevelType.SoftLimit,
        ChecklistScaleLevelType.Curious,
        ChecklistScaleLevelType.Enjoy,
        ChecklistScaleLevelType.Favorite,
      ]);
      expect(presentation.skip).toBeNull();
    },
  );
});

describe('isSkipped and buildSkipPatch', () => {
  const dualFields = ['primaryScale', 'secondaryScale'] as const;
  const singleFields = ['primaryScale'] as const;

  // Cenário: pergunta de dois papéis ainda sem resposta, depois pulada, depois limpa.
  // Objetivo: Pular grava 0 nos dois papéis; o segundo clique limpa os dois.
  it('should write 0 on every dual role and clear them on the second skip', () => {
    // Arrange / Act
    const skipped = buildSkipPatch(undefined, dualFields);
    const cleared = buildSkipPatch(skipped, dualFields);

    // Assert
    expect(skipped).toEqual({
      primaryScale: ChecklistScaleLevelType.NotApplicable,
      secondaryScale: ChecklistScaleLevelType.NotApplicable,
    });
    expect(isSkipped(skipped, dualFields)).toBe(true);
    expect(cleared).toEqual({ primaryScale: undefined, secondaryScale: undefined });
    expect(isSkipped(cleared, dualFields)).toBe(false);
  });

  // Cenário: pergunta de um papel só.
  // Objetivo: Pular grava 0 nesse papel; o 0 nunca é tratado como ausência.
  it('should write 0 on a single role and treat 0 as skipped', () => {
    // Arrange / Act
    const skipped = buildSkipPatch(undefined, singleFields);

    // Assert
    expect(skipped).toEqual({ primaryScale: ChecklistScaleLevelType.NotApplicable });
    expect(isSkipped({ primaryScale: ChecklistScaleLevelType.NotApplicable }, singleFields)).toBe(
      true,
    );
    expect(isSkipped({ primaryScale: ChecklistScaleLevelType.HardLimit }, singleFields)).toBe(
      false,
    );
    expect(isSkipped(undefined, singleFields)).toBe(false);
  });

  // Cenário: pergunta pulada e, em seguida, Não escolhido só no papel primário.
  // Objetivo: o outro papel continua 0 (RN-07).
  it('should keep the other role at 0 after answering one role', () => {
    // Arrange
    const skipped = {
      primaryScale: ChecklistScaleLevelType.NotApplicable,
      secondaryScale: ChecklistScaleLevelType.NotApplicable,
    };

    // Act
    const afterPrimary = { ...skipped, primaryScale: ChecklistScaleLevelType.HardLimit };

    // Assert
    expect(afterPrimary.secondaryScale).toBe(ChecklistScaleLevelType.NotApplicable);
    expect(isSkipped(afterPrimary, dualFields)).toBe(false);
  });
});

describe('resolvePresentedItemScales', () => {
  // Cenário: item com as escalas da Simplificada.
  // Objetivo: o recorte segue os botões, sem o 0.
  it('should keep presented buttons that the item still offers', () => {
    // Arrange
    const presentation = resolveScalePresentation(
      schema(ChecklistVersionType.Simplified, SIMPLIFIED_SCALES),
    );

    // Act
    const scales = resolvePresentedItemScales(presentation, SIMPLIFIED_SCALES);

    // Assert
    expect(scales.map((scale) => scale.value)).toEqual([
      ChecklistScaleLevelType.HardLimit,
      ChecklistScaleLevelType.Curious,
      ChecklistScaleLevelType.Enjoy,
    ]);
  });
});
