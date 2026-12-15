/**
 * Origem de uma pergunta ou grupo do checklist (`Custom` é reservado: não é gravado nem aceito na entrada).
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistItemOriginType.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistItemOriginType {
  /** `base`. */
  Base = 0,
  /** `custom`. */
  Custom = 1,
}
