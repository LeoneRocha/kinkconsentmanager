/**
 * Modo de preenchimento gravado junto das respostas na conta (`viewMode` do `answersJson`); `Classic` = 0 é válido e
 * nunca é ausência. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistViewModeType.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistViewModeType {
  /** `classic`. */
  Classic = 0,
  /** `quick_fill`. */
  QuickFill = 1,
  /** `stepper`. */
  Stepper = 2,
  /** `full`. */
  Full = 3,
}
