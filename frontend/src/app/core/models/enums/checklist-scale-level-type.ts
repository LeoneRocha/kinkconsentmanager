/**
 * Nível da escala de resposta (`NotApplicable` = 0 é válido e nunca é ausência).
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistScaleLevelType.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistScaleLevelType {
  /** `not_applicable`. */
  NotApplicable = 0,
  /** `hard_limit`. */
  HardLimit = 1,
  /** `soft_limit`. */
  SoftLimit = 2,
  /** `curious`. */
  Curious = 3,
  /** `enjoy`. */
  Enjoy = 4,
  /** `favorite`. */
  Favorite = 5,
}
