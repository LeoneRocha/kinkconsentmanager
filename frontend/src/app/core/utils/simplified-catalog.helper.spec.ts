import { TestBed } from '@angular/core/testing';
import rawCompleteCatalog from '../../../assets/schemas/checklist-v1-complete.json';
import { collectValidScaleValues } from '../models/checklist-options.helpers';
import { ChecklistSchema } from '../models/checklist-schema.model';
import {
  ChecklistQuestionType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';
import {
  ChecklistCatalogService,
  normalizeChecklistCatalog,
} from '../services/checklist-catalog.service';
import { ChecklistStateService } from '../services/checklist-state.service';
import { projectSimplifiedCatalog } from './simplified-catalog.helper';

/** UIDs das perguntas de escala do schema, na ordem do catálogo. */
function scaleQuestionUids(schema: ChecklistSchema): string[] {
  return schema.groups.flatMap((group) =>
    group.items
      .filter((item) => item.type === ChecklistQuestionType.ScaleMatrix)
      .map((item) => item.questionUid),
  );
}

/** Níveis declarados em `schema.scales`; o 0 entra na lista quando presente. */
function scaleLevels(schema: ChecklistSchema): ChecklistScaleLevelType[] {
  return schema.scales.map((scale) => scale.value ?? scale.id);
}

describe('projectSimplifiedCatalog', () => {
  const complete = normalizeChecklistCatalog(rawCompleteCatalog);

  // Cenário: catálogo real da Completa projetado na Simplificada.
  // Objetivo: os itens de escala são os mesmos da Completa, sem fixar o total.
  it('should keep the same scale questions as the Complete catalog', () => {
    // Arrange
    const completeScaleUids = scaleQuestionUids(complete);

    // Act
    const simplified = projectSimplifiedCatalog(complete);

    // Assert
    expect(scaleQuestionUids(simplified)).toEqual(completeScaleUids);
    expect(
      simplified.groups.every((group) =>
        group.items.every((item) => item.type === ChecklistQuestionType.ScaleMatrix),
      ),
    ).toBe(true);
  });

  // Cenário: grupos da Completa que só têm escolha ou texto.
  // Objetivo: esses grupos saem da Simplificada.
  it('should drop groups that have no scale questions', () => {
    // Arrange
    const groupsWithoutScale = complete.groups
      .filter((group) =>
        group.items.every((item) => item.type !== ChecklistQuestionType.ScaleMatrix),
      )
      .map((group) => group.id);

    // Act
    const simplified = projectSimplifiedCatalog(complete);

    // Assert
    expect(groupsWithoutScale.length).toBeGreaterThan(0);
    expect(simplified.groups.map((group) => group.id)).toEqual(
      expect.not.arrayContaining(groupsWithoutScale),
    );
    expect(simplified.groups.every((group) => group.items.length > 0)).toBe(true);
  });

  // Cenário: escalas da Completa com os seis níveis.
  // Objetivo: a Simplificada declara só 0, 1, 3 e 4; o 0 permanece.
  it('should keep only the four Simplified scale levels including 0', () => {
    // Arrange
    const completeLevels = scaleLevels(complete);

    // Act
    const simplified = projectSimplifiedCatalog(complete);

    // Assert
    expect(completeLevels).toEqual([
      ChecklistScaleLevelType.NotApplicable,
      ChecklistScaleLevelType.HardLimit,
      ChecklistScaleLevelType.SoftLimit,
      ChecklistScaleLevelType.Curious,
      ChecklistScaleLevelType.Enjoy,
      ChecklistScaleLevelType.Favorite,
    ]);
    expect(scaleLevels(simplified)).toEqual([
      ChecklistScaleLevelType.NotApplicable,
      ChecklistScaleLevelType.HardLimit,
      ChecklistScaleLevelType.Curious,
      ChecklistScaleLevelType.Enjoy,
    ]);
    expect(simplified.versionType).toBe(ChecklistVersionType.Simplified);
    expect(collectValidScaleValues(simplified).has(ChecklistScaleLevelType.NotApplicable)).toBe(
      true,
    );
  });

  // Cenário: a Completa é projetada e depois lida de novo.
  // Objetivo: a Completa permanece inalterada (níveis, grupos e versionType 1).
  it('should not change the Complete catalog when projecting', () => {
    // Arrange
    const completeSnapshot = {
      versionType: complete.versionType,
      scaleCount: complete.scales.length,
      groupIds: complete.groups.map((group) => group.id),
      itemCount: complete.groups.reduce((total, group) => total + group.items.length, 0),
    };

    // Act
    projectSimplifiedCatalog(complete);

    // Assert
    expect(complete.versionType).toBe(ChecklistVersionType.Complete);
    expect(complete.scales).toHaveLength(completeSnapshot.scaleCount);
    expect(complete.groups.map((group) => group.id)).toEqual(completeSnapshot.groupIds);
    expect(complete.groups.reduce((total, group) => total + group.items.length, 0)).toBe(
      completeSnapshot.itemCount,
    );
  });
});

describe('Simplified catalog answers', () => {
  let state: ChecklistStateService;
  let scaleItemId: string;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    TestBed.inject(ChecklistCatalogService);
    state = TestBed.inject(ChecklistStateService);
    const simplified = projectSimplifiedCatalog(normalizeChecklistCatalog(rawCompleteCatalog));
    state.initializeSchema(simplified);
    const firstScale = simplified.groups[0]?.items[0];
    if (firstScale === undefined) {
      throw new Error('Simplified catalog has no scale question.');
    }
    scaleItemId = firstScale.id;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  // Cenário: resposta 0 (Pular / Não se aplica) no catálogo projetado.
  // Objetivo: o 0 sobrevive a normalizeResponse porque permanece em schema.scales.
  it('should keep a 0 scale answer after normalizeResponse', () => {
    // Arrange
    const answer = { primaryScale: ChecklistScaleLevelType.NotApplicable };

    // Act
    state.setItemAnswer(scaleItemId, answer);

    // Assert
    expect(state.answers()[scaleItemId]).toEqual({
      primaryScale: ChecklistScaleLevelType.NotApplicable,
    });
    expect(state.answers()[scaleItemId]?.primaryScale).toBe(0);
  });

  // Cenário: respostas 2 (limite flexível) e 5 (favorito) na Simplificada.
  // Objetivo: normalizeResponse descarta os níveis que a projeção tirou do schema.
  it.each([ChecklistScaleLevelType.SoftLimit, ChecklistScaleLevelType.Favorite])(
    'should discard scale answer %s after normalizeResponse',
    (level) => {
      // Arrange
      const answer = { primaryScale: level };

      // Act
      state.setItemAnswer(scaleItemId, answer);

      // Assert
      expect(state.answers()[scaleItemId]).toBeUndefined();
    },
  );
});
