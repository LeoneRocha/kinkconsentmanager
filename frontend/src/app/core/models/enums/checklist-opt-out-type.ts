/**
 * Recusa de resposta em pergunta sem escala (`NotApplicable` = 0 é válido e nunca é ausência).
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistOptOutType.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistOptOutType {
  /** `not_applicable`. */
  NotApplicable = 0,
  /** `prefer_not_to_answer`. */
  PreferNotToAnswer = 1,
}
