/**
 * Versão do checklist (`Minimal` = 0 é válido e nunca é ausência).
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistVersionType.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistVersionType {
  /** Versão mínima: perguntas essenciais. */
  Minimal = 0,
  /** Versão completa: mínima mais as perguntas adicionais. */
  Complete = 1,
  /** Checklist personalizado do usuário. */
  UserCustom = 2,
  /** Checklist personalizado a partir de modelo. */
  TemplateCustom = 3,
  /** Edição Simplificada: projeção da Completa, só com perguntas de escala. */
  Simplified = 4,
}

/** Indica se o valor é um `ChecklistVersionType` conhecido (o 0 é válido). */
export function isChecklistVersionType(raw: unknown): raw is ChecklistVersionType {
  return (
    typeof raw === 'number' &&
    (raw === ChecklistVersionType.Minimal ||
      raw === ChecklistVersionType.Complete ||
      raw === ChecklistVersionType.UserCustom ||
      raw === ChecklistVersionType.TemplateCustom ||
      raw === ChecklistVersionType.Simplified)
  );
}
