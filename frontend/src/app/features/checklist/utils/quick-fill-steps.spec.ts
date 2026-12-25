import rawMinimal from '../../../../assets/schemas/checklist-v1.json';
import rawComplete from '../../../../assets/schemas/checklist-v1-complete.json';
import { ChecklistIcons, ItemDefinition } from '../../../core/models';
import { ChecklistQuestionType, ChecklistRolePairType } from '../../../core/models/enums';
import { buildCompleteTexts } from '../../../core/testing/complete-catalog.fixtures';
import { buildGroup } from '../../../core/testing/checklist-schema.fixtures';
import { normalizeChecklistCatalog } from '../../../core/services/checklist-catalog.service';
import { buildQuickFillSteps } from './quick-fill-steps';

type ItemInput = Pick<ItemDefinition, 'type'> & Partial<ItemDefinition>;

const { GivingReceiving, DominantSubmissive } = ChecklistRolePairType;

/** Passo da única pergunta de um grupo de "Dar" e "Receber" com os ícones informados. */
function buildStep(item: ItemInput, icons?: ChecklistIcons) {
  const group = {
    ...buildGroup({
      id: 'grp_impact_play',
      order: 1,
      defaultDualRole: true,
      rolePairId: GivingReceiving,
      items: [{ id: 'item_flogger', ...item }],
    }),
    ...(icons ? { icons } : {}),
  };
  return buildQuickFillSteps([group], buildCompleteTexts('pt-BR'), 'Sua resposta')[0];
}

describe('buildQuickFillSteps icons', () => {
  const scale = { type: ChecklistQuestionType.ScaleMatrix };

  // Cenário: o catálogo define ícones diferentes dos do par de papéis.
  // Objetivo: valem os do catálogo.
  it('should use the icons declared by the group', () => {
    // Arrange / Act
    const step = buildStep(scale, { primary: 'self', secondary: 'partner' });

    // Assert
    expect(step.roles.map((role) => role.icon)).toEqual(['self', 'partner']);
    expect(step.icon).toBeUndefined();
  });

  // Cenário: a pergunta define os dois ícones, ou só o segundo.
  // Objetivo: vale o da pergunta; o que faltar vem do grupo.
  it.each([
    [{ primary: 'leash', secondary: 'collar-leash' }, ['leash', 'collar-leash']],
    [{ secondary: 'submissive' }, ['give', 'submissive']],
  ] as const)('should prefer the question icons %j over the group ones', (icons, expected) => {
    // Arrange / Act
    const step = buildStep({ ...scale, icons }, { primary: 'give', secondary: 'receive' });

    // Assert
    expect(step.roles.map((role) => role.icon)).toEqual(expected);
  });

  // Cenário: pergunta de um papel só e pergunta de múltipla escolha com ícone próprio.
  // Objetivo: o da pergunta vence o do grupo também sem dois papéis.
  it('should prefer the question icon in single role and choice questions', () => {
    // Arrange
    const icons = { primary: 'leash' } as const;
    const choice = { type: ChecklistQuestionType.MultipleChoice };

    // Act
    const single = buildStep({ ...scale, dualRole: false, icons }, { primary: 'partner' });
    const multiple = buildStep({ ...choice, icons }, { primary: 'dominant' });

    // Assert
    expect(single.roles.map((role) => role.icon)).toEqual(['leash']);
    expect(multiple.icon).toBe('leash');
  });

  // Cenário: grupo sem ícones no catálogo.
  // Objetivo: usar os do par de papéis.
  it('should fall back to the role pair icons', () => {
    // Arrange / Act
    const step = buildStep(scale);

    // Assert
    expect(step.roles.map((role) => role.icon)).toEqual(['give', 'receive']);
  });

  // Cenário: a pergunta troca o par de papéis do grupo.
  // Objetivo: não mostrar o ícone de outro papel.
  it('should use the icons of the question role pair when it differs from the group', () => {
    // Arrange / Act
    const step = buildStep(
      { ...scale, rolePairId: DominantSubmissive },
      { primary: 'give', secondary: 'receive' },
    );

    // Assert
    expect(step.roles.map((role) => role.icon)).toEqual(['dominant', 'submissive']);
  });

  // Cenário: pergunta de escala com um papel só.
  // Objetivo: usar o ícone único do grupo; se o grupo tem dois, usar o genérico.
  it.each([
    [{ primary: 'partner' }, 'partner'],
    [{ primary: 'give', secondary: 'receive' }, 'self'],
  ] as const)('should resolve the single role icon from %j', (icons, expected) => {
    // Arrange / Act
    const step = buildStep({ ...scale, dualRole: false }, icons);

    // Assert
    expect(step.roles.map((role) => role.icon)).toEqual([expected]);
  });

  // Cenário: pergunta de um papel só que troca o par de papéis do grupo.
  // Objetivo: não herdar o ícone do grupo.
  it('should not inherit the group icon in a single role question with another role pair', () => {
    // Arrange / Act
    const step = buildStep(
      { ...scale, dualRole: false, rolePairId: DominantSubmissive },
      { primary: 'partner' },
    );

    // Assert
    expect(step.roles.map((role) => role.icon)).toEqual(['self']);
  });

  // Cenário: pergunta de múltipla escolha, com e sem ícone no grupo.
  // Objetivo: o ícone é opcional e vem só do catálogo.
  it('should expose the group icon for questions without a scale only when declared', () => {
    // Arrange
    const choice = { type: ChecklistQuestionType.MultipleChoice };

    // Act
    const withIcon = buildStep(choice, { primary: 'dominant' });
    const withoutIcon = buildStep(choice);

    // Assert
    expect(withIcon.icon).toBe('dominant');
    expect(withIcon.roles).toEqual([]);
    expect(withoutIcon.icon).toBeUndefined();
  });
});

describe.each([
  ['Minimal', rawMinimal],
  ['Complete', rawComplete],
])('buildQuickFillSteps with the %s catalog', (_edition, rawCatalog) => {
  const { groups } = normalizeChecklistCatalog(rawCatalog);
  const steps = buildQuickFillSteps(groups, buildCompleteTexts('pt-BR'), 'Sua resposta');
  const questions = groups.flatMap((group) => group.items.map((item) => ({ group, item })));

  /** Ícones mostrados na pergunta: um por papel ou, sem escala, o do título. */
  function shownIcons(itemId: string): readonly (string | undefined)[] {
    const step = steps.find((candidate) => candidate.itemId === itemId);
    return step?.roles.length ? step.roles.map((role) => role.icon) : [step?.icon];
  }

  // Cenário: perguntas do catálogo real que declaram `icons`, sejam quais forem.
  // Objetivo: a tela mostra o ícone da própria pergunta.
  it('should show the own icons of every question that declares them', () => {
    // Arrange
    const declared = questions.filter(({ item }) => item.icons);

    // Act
    const wrong = declared.filter(({ item }) => {
      const shown = shownIcons(item.id);
      return [item.icons?.primary, item.icons?.secondary].some(
        (icon, index) => icon !== undefined && shown[index] !== icon,
      );
    });

    // Assert
    expect(declared.length).toBeGreaterThan(0);
    expect(wrong.map(({ item }) => item.id)).toEqual([]);
  });

  // Cenário: perguntas sem `icons`, com os mesmos papéis do grupo.
  // Objetivo: a tela mostra o ícone do grupo, que é o padrão.
  it('should show the group icons in every question that does not declare its own', () => {
    // Arrange
    const inheriting = questions
      .filter(({ item }) => !item.icons)
      .map(({ group, item }) => {
        const { primary, secondary } = group.icons ?? {};
        const samePair = (item.rolePairId ?? group.rolePairId) === group.rolePairId;
        return { id: item.id, samePair, icons: secondary ? [primary, secondary] : [primary] };
      })
      .filter(({ id, samePair, icons }) => samePair && shownIcons(id).length === icons.length);

    // Act
    const wrong = inheriting.filter(({ id, icons }) => `${shownIcons(id)}` !== `${icons}`);

    // Assert
    expect(inheriting.length).toBeGreaterThan(0);
    expect(wrong.map(({ id }) => id)).toEqual([]);
  });
});
