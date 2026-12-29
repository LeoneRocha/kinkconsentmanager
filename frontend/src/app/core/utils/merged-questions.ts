/** Pergunta retirada do catálogo cuja resposta passa a valer para a pergunta que permanece. */
export interface MergedQuestion {
  /** ID legado da pergunta que permanece. */
  readonly targetId: string;
  /** ID legado da pergunta aposentada. */
  readonly retiredId: string;
  /** UID da pergunta aposentada. */
  readonly retiredUid: string;
}

/** Perguntas unificadas por decisão do PO; o backend mantém o mesmo mapa em `ChecklistMergedQuestions`. */
export const MERGED_QUESTIONS: readonly MergedQuestion[] = [
  {
    targetId: 'item_phone_sex_others',
    retiredId: 'item_phone_sex_partner',
    retiredUid: 'question_f70ab8e7-a6dc-4d04-b022-800fca250f0d',
  },
];
