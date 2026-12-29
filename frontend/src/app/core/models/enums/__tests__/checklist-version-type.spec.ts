import { ChecklistVersionType, isChecklistVersionType } from '../checklist-version-type';

describe('ChecklistVersionType', () => {
  it('should keep the frozen numeric values', () => {
    // Cenário: contrato de persistência e de API congelado (0, 1, 2, 3, 4).
    // Objetivo: impedir renumeração acidental.
    expect(ChecklistVersionType.Minimal).toBe(0);
    expect(ChecklistVersionType.Complete).toBe(1);
    expect(ChecklistVersionType.UserCustom).toBe(2);
    expect(ChecklistVersionType.TemplateCustom).toBe(3);
    expect(ChecklistVersionType.Simplified).toBe(4);
  });

  it('should accept only known numeric values, treating 0 as a value', () => {
    // Cenário: guard com valores válidos e inválidos.
    // Objetivo: 0 e 4 válidos; 99, strings e null recusados.
    expect(isChecklistVersionType(0)).toBe(true);
    expect(isChecklistVersionType(3)).toBe(true);
    expect(isChecklistVersionType(4)).toBe(true);
    expect(isChecklistVersionType(99)).toBe(false);
    expect(isChecklistVersionType('0')).toBe(false);
    expect(isChecklistVersionType(null)).toBe(false);
  });
});
