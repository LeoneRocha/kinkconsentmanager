/**
 * Status de revisão de uma resposta (`Prefilled` = 0 é válido e nunca é ausência).
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistReviewStatus.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistReviewStatus {
  /** `prefilled`. */
  Prefilled = 0,
  /** `reviewed`. */
  Reviewed = 1,
}
