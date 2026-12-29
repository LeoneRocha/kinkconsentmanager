import { ChecklistVersionType } from '../models/enums';
import type { ChecklistCatalogRequest } from '../models/checklist-catalog-request.model';
import {
  buildCatalogRequestForVersion,
  editionNameKey,
  isEditionUpgrade,
  isFillableVersion,
  resolveCatalogPath,
  resolveVersionType,
} from './checklist-version.helper';

describe('checklist-version.helper', () => {
  describe('resolveCatalogPath', () => {
    it('should map Minimal (0) to the checklist-v1 catalog', () => {
      // Cenário: versão Mínima, valor 0.
      // Objetivo: 0 é valor válido e aponta para o arquivo da versão Mínima.
      const result = resolveCatalogPath(ChecklistVersionType.Minimal);

      expect(result).toBe('assets/schemas/checklist-v1.json');
    });

    it('should map Complete (1) to the checklist-v1-complete catalog, a different file from Minimal', () => {
      // Cenário: versão Completa, valor 1.
      // Objetivo: cada versão tem seu próprio arquivo; a Completa não reaproveita o da Mínima.
      const complete = resolveCatalogPath(ChecklistVersionType.Complete);

      expect(complete).toBe('assets/schemas/checklist-v1-complete.json');
      expect(complete).not.toBe(resolveCatalogPath(ChecklistVersionType.Minimal));
    });

    it('should map Simplified (4) to the Complete catalog file', () => {
      // Cenário: versão Simplificada, valor 4.
      // Objetivo: a Simplificada reutiliza o arquivo da Completa; o número 4 não escolhe outro arquivo.
      // Arrange / Act
      const simplified = resolveCatalogPath(ChecklistVersionType.Simplified);

      // Assert
      expect(simplified).toBe('assets/schemas/checklist-v1-complete.json');
      expect(simplified).toBe(resolveCatalogPath(ChecklistVersionType.Complete));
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

  describe('isFillableVersion', () => {
    it('should accept Minimal, Complete and Simplified and refuse the custom and unknown editions', () => {
      // Cenário: o carregamento por edição está pronto para as três edições base.
      // Objetivo: Mínima, Completa e Simplificada são preenchíveis; reservadas e desconhecido não são.
      expect(isFillableVersion(ChecklistVersionType.Minimal)).toBe(true);
      expect(isFillableVersion(ChecklistVersionType.Complete)).toBe(true);
      expect(isFillableVersion(ChecklistVersionType.Simplified)).toBe(true);
      expect(isFillableVersion(ChecklistVersionType.TemplateCustom)).toBe(false);
      expect(isFillableVersion(ChecklistVersionType.UserCustom)).toBe(false);
      expect(isFillableVersion(99 as ChecklistVersionType)).toBe(false);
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
      expect(resolveVersionType(4)).toBe(ChecklistVersionType.Simplified);
    });

    it('should return null for unknown or non-numeric values', () => {
      // Cenário: valor desconhecido na entrada.
      // Objetivo: sinalizar recusa com null.
      expect(resolveVersionType(99)).toBeNull();
      expect(resolveVersionType('0')).toBeNull();
      expect(resolveVersionType(1.5)).toBeNull();
    });
  });

  describe('isEditionUpgrade', () => {
    // Cenário: as nove combinações das edições 0, 1 e 4.
    // Objetivo: só 0→1 e 4→1 mantêm as respostas; o número 4 não é maior que 1.
    it.each<[ChecklistVersionType, ChecklistVersionType, boolean]>([
      [ChecklistVersionType.Minimal, ChecklistVersionType.Minimal, false],
      [ChecklistVersionType.Minimal, ChecklistVersionType.Complete, true],
      [ChecklistVersionType.Minimal, ChecklistVersionType.Simplified, false],
      [ChecklistVersionType.Complete, ChecklistVersionType.Minimal, false],
      [ChecklistVersionType.Complete, ChecklistVersionType.Complete, false],
      [ChecklistVersionType.Complete, ChecklistVersionType.Simplified, false],
      [ChecklistVersionType.Simplified, ChecklistVersionType.Minimal, false],
      [ChecklistVersionType.Simplified, ChecklistVersionType.Complete, true],
      [ChecklistVersionType.Simplified, ChecklistVersionType.Simplified, false],
    ])('should treat upgrade from %s to %s as %s', (from, to, expected) => {
      // Arrange / Act
      const result = isEditionUpgrade(from, to);

      // Assert
      expect(result).toBe(expected);
    });
  });

  describe('buildCatalogRequestForVersion', () => {
    const base: ChecklistCatalogRequest = { version: '3.1', source: 'static' };

    it('should omit versionType for Minimal (0)', () => {
      // Cenário: pedido da Mínima, valor 0.
      // Objetivo: 0 é válido e o request base permanece sem o campo.
      // Arrange / Act
      const result = buildCatalogRequestForVersion(base, ChecklistVersionType.Minimal);

      // Assert
      expect(result).toBe(base);
      expect(result.versionType).toBeUndefined();
    });

    it('should send versionType 1 for Complete', () => {
      // Cenário: pedido da Completa.
      // Objetivo: o campo vai no request para escolher o arquivo.
      // Arrange / Act
      const result = buildCatalogRequestForVersion(base, ChecklistVersionType.Complete);

      // Assert
      expect(result).toEqual({ ...base, versionType: ChecklistVersionType.Complete });
    });

    it('should send versionType 4 for Simplified', () => {
      // Cenário: pedido da Simplificada, valor 4.
      // Objetivo: o 4 não é omitido, mesmo reutilizando o arquivo da Completa.
      // Arrange / Act
      const result = buildCatalogRequestForVersion(base, ChecklistVersionType.Simplified);

      // Assert
      expect(result).toEqual({ ...base, versionType: ChecklistVersionType.Simplified });
      expect(result.versionType).toBe(4);
    });
  });

  describe('editionNameKey', () => {
    it('should map each fillable edition to its short i18n key', () => {
      // Cenário: nomes curtos das três edições preenchíveis.
      // Objetivo: a Simplificada não cai no nome da Mínima; o 0 continua mapeado.
      // Arrange / Act / Assert
      expect(editionNameKey(ChecklistVersionType.Minimal)).toBe('checklistEditionShortMinimal');
      expect(editionNameKey(ChecklistVersionType.Complete)).toBe('checklistEditionShortComplete');
      expect(editionNameKey(ChecklistVersionType.Simplified)).toBe(
        'checklistEditionShortSimplified',
      );
    });
  });
});
