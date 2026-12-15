/**
 * Par de papéis que define os rótulos principal e secundário.
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistRolePair.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistRolePair {
  /** `general`. */
  General = 0,
  /** `giving_receiving`. */
  GivingReceiving = 1,
  /** `dominant_submissive`. */
  DominantSubmissive = 2,
  /** `self_partner`. */
  SelfPartner = 3,
}
