/**
 * Status de revisão de uma resposta (`Prefilled` = 0 é válido e nunca é ausência).
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistReviewStatusType.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistReviewStatusType {
  /** `prefilled`. */
  Prefilled = 0,
  /** `reviewed`. */
  Reviewed = 1,
}
