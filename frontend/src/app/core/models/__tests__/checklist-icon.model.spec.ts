import {
  CHECKLIST_ICON_CATALOG,
  CHECKLIST_ICON_NAMES,
  isChecklistIconName,
} from '../checklist-icon.model';

describe('checklist icon catalog', () => {
  // Cenário: catálogo de ícones que o editor vai carregar.
  // Objetivo: nenhum tema vazio e cada nome em um tema só, para não aparecer repetido na lista.
  it('should list every icon in a single theme', () => {
    // Arrange / Act
    const themes: readonly (readonly string[])[] = Object.values(CHECKLIST_ICON_CATALOG);

    // Assert
    expect(themes.every((names) => names.length > 0)).toBe(true);
    expect(new Set(CHECKLIST_ICON_NAMES).size).toBe(themes.flat().length);
  });

  // Cenário: nomes do catálogo e valores inválidos.
  // Objetivo: aceitar só os nomes do catálogo.
  it('should accept only catalog names', () => {
    // Arrange / Act / Assert
    expect(CHECKLIST_ICON_NAMES.every(isChecklistIconName)).toBe(true);
    expect(isChecklistIconName('questionTypes')).toBe(false);
    expect(isChecklistIconName(null)).toBe(false);
  });
});
