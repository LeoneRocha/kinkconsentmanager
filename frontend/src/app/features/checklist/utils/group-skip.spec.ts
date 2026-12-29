import { buildGroup } from '../../../core/testing/checklist-schema.fixtures';
import { ChecklistReviewStatusType, ChecklistScaleLevelType } from '../../../core/models/enums';
import { buildGroupSkip } from './group-skip';

const { NotApplicable, Enjoy } = ChecklistScaleLevelType;
const GROUPS = [
  buildGroup({
    id: 'group_rope',
    defaultDualRole: true,
    items: [{ id: 'item_rope' }, { id: 'item_cuffs' }],
  }),
];
const SKIPPED = { primaryScale: NotApplicable, secondaryScale: NotApplicable };

describe('buildGroupSkip', () => {
  // Cenário: uma pergunta respondida e uma já pulada.
  // Objetivo: 0 em todas, inclusive na respondida, sem limpar a que já estava pulada.
  it('should mark every visible question with 0, answered ones included', () => {
    // Act
    const skip = buildGroupSkip(GROUPS, {
      item_rope: { primaryScale: Enjoy, secondaryScale: Enjoy },
      item_cuffs: SKIPPED,
    });

    // Assert
    expect(skip.allSkipped).toBe(false);
    expect(skip.changes).toEqual([
      { itemId: 'item_rope', patch: SKIPPED },
      { itemId: 'item_cuffs', patch: SKIPPED },
    ]);
  });

  // Cenário: tudo o que é visível já está pulado.
  // Objetivo: o lote limpa.
  it('should clear when everything visible is already skipped', () => {
    // Act
    const skip = buildGroupSkip(GROUPS, { item_rope: SKIPPED, item_cuffs: SKIPPED });

    // Assert
    expect(skip.allSkipped).toBe(true);
    expect(skip.changes.map((change) => change.patch)).toEqual([
      { primaryScale: undefined, secondaryScale: undefined },
      { primaryScale: undefined, secondaryScale: undefined },
    ]);
  });

  // Cenário: resposta pré-preenchida no alcance.
  // Objetivo: pular é decisão da pessoa, então ela passa a revisada.
  it('should mark a prefilled question as reviewed', () => {
    // Act
    const skip = buildGroupSkip(GROUPS, {
      item_rope: { primaryScale: Enjoy, reviewStatus: ChecklistReviewStatusType.Prefilled },
    });

    // Assert
    expect(skip.changes[0].patch.reviewStatus).toBe(ChecklistReviewStatusType.Reviewed);
    expect(skip.changes[1].patch.reviewStatus).toBeUndefined();
  });

  // Cenário: nada visível.
  // Objetivo: sem alvo, o botão fica desabilitado.
  it('should have no targets without visible groups', () => {
    // Act
    const skip = buildGroupSkip([], {});

    // Assert
    expect(skip).toEqual({ hasTargets: false, allSkipped: false, changes: [] });
  });

  // Cenário: pergunta de um papel só.
  // Objetivo: o lote marca e limpa apenas o papel primário.
  it('should handle a single-role question', () => {
    // Arrange
    const single = [buildGroup({ id: 'group_one', items: [{ id: 'item_one' }] })];

    // Act
    const mark = buildGroupSkip(single, {});
    const clear = buildGroupSkip(single, { item_one: { primaryScale: NotApplicable } });

    // Assert
    expect(mark.changes).toEqual([{ itemId: 'item_one', patch: { primaryScale: NotApplicable } }]);
    expect(clear.allSkipped).toBe(true);
    expect(clear.changes).toEqual([{ itemId: 'item_one', patch: { primaryScale: undefined } }]);
  });
});
