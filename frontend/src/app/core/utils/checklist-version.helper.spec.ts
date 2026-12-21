import { ChecklistVersionType } from '../models/enums';
import { resolveCatalogPath, resolveVersionType } from './checklist-version.helper';

describe('checklist-version.helper', () => {
  describe('resolveCatalogPath', () => {
    it('should map Minimal (0) to the checklist-v1 catalog', () => {
      // Cenário: versão Mínima, valor 0.
      // Objetivo: 0 é valor válido e aponta para o arquivo da versão Mínima.
      const result = resolveCatalogPath(ChecklistVersionType.Minimal);

      expect(result).toBe('assets/schemas/checklist-v1.json');
    });

    it('should return null for Complete, which has no catalog file yet', () => {
      // Cenário: versão Completa antes da Etapa 3.
      // Objetivo: sem arquivo, o registro devolve null.
      expect(resolveCatalogPath(ChecklistVersionType.Complete)).toBeNull();
    });

    it('should return null for the reserved custom versions', () => {
      // Cenário: UserCustom e TemplateCustom reservadas.
      // Objetivo: não resolvem catálogo estático.
      expect(resolveCatalogPath(ChecklistVersionType.UserCustom)).toBeNull();
      expect(resolveCatalogPath(ChecklistVersionType.TemplateCustom)).toBeNull();
    });

    it('should return null for an unknown version', () => {
      // Cenário: valor fora do enum.
      // Objetivo: nunca devolver caminho para valor desconhecido.
      expect(resolveCatalogPath(99 as ChecklistVersionType)).toBeNull();
    });
  });

  describe('resolveVersionType', () => {
    it('should resolve null and undefined to Minimal', () => {
      // Cenário: rascunho antigo sem o campo.
      // Objetivo: ausência equivale a Mínima.
      expect(resolveVersionType(null)).toBe(ChecklistVersionType.Minimal);
      expect(resolveVersionType(undefined)).toBe(ChecklistVersionType.Minimal);
    });

    it('should treat 0 as a valid value and keep known values', () => {
      // Cenário: valores válidos, incluindo 0.
      // Objetivo: 0 não é tratado como ausência.
      expect(resolveVersionType(0)).toBe(ChecklistVersionType.Minimal);
      expect(resolveVersionType(1)).toBe(ChecklistVersionType.Complete);
      expect(resolveVersionType(2)).toBe(ChecklistVersionType.UserCustom);
      expect(resolveVersionType(3)).toBe(ChecklistVersionType.TemplateCustom);
    });

    it('should return null for unknown or non-numeric values', () => {
      // Cenário: valor desconhecido na entrada.
      // Objetivo: sinalizar recusa com null.
      expect(resolveVersionType(99)).toBeNull();
      expect(resolveVersionType('0')).toBeNull();
      expect(resolveVersionType(1.5)).toBeNull();
    });
  });
});
