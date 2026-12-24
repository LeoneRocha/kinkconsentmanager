/**
 * Grupo de ordenação de um grupo de perguntas: os de escolha aparecem antes dos de escala.
 * Valores congelados: nunca renumerar nem reutilizar (contrato do catálogo). A ordem dos valores é a ordem de exibição.
 * Espelha `Domain/Enums/ChecklistOrderGroupType.cs` do backend; só existe como número.
 */
export enum ChecklistOrderGroupType {
  /** Perguntas de escolha (única ou múltipla) e de texto; 0 não é ausência. */
  MultipleChoice = 0,
  /** Perguntas de escala. */
  ScaleChoice = 1,
}
