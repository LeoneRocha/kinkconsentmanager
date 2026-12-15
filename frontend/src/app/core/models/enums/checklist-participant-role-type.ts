/**
 * Papel de participante que uma pergunta ou grupo pode contemplar.
 * Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
 * Espelha `Domain/Enums/ChecklistParticipantRoleType.cs` do backend; usa `enum` regular (não `const enum`) por causa de `isolatedModules`.
 */
export enum ChecklistParticipantRoleType {
  /** `top`. */
  Top = 0,
  /** `bottom`. */
  Bottom = 1,
  /** `switch`. */
  Switch = 2,
  /** `dominant`. */
  Dominant = 3,
  /** `submissive`. */
  Submissive = 4,
  /** `sadist`. */
  Sadist = 5,
  /** `masochist`. */
  Masochist = 6,
  /** `fetishist`. */
  Fetishist = 7,
  /** `rigger`. */
  Rigger = 8,
  /** `bunny`. */
  Bunny = 9,
  /** `other`. */
  Other = 10,
}
