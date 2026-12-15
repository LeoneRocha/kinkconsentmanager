/**
 * Tipo de pergunta do checklist.
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistQuestionType.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistQuestionType {
  /** `single_choice`. */
  SingleChoice = 0,
  /** `multiple_choice`. */
  MultipleChoice = 1,
  /** `restricted_text`. */
  RestrictedText = 2,
  /** `scale_matrix`. */
  ScaleMatrix = 3,
}
