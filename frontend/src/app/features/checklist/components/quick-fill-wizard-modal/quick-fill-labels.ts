/** Rótulos textuais do assistente de preenchimento rápido. */
export interface QuickFillLabels {
  readonly title: string;
  readonly prev: string;
  readonly next: string;
  readonly clearKey: string;
  readonly shortcutHint: string;
  /** Dica da escolha única; `{count}` é a quantidade de atalhos numéricos. */
  readonly choiceHint?: string;
  /** Dica da escolha múltipla; `{count}` é a quantidade de atalhos numéricos. */
  readonly multipleHint?: string;
  /** Dica do texto livre, em que os atalhos numéricos não valem. */
  readonly textHint?: string;
  readonly empty: string;
  readonly close: string;
  readonly prefilledBadge?: string;
  readonly prefilledBadgeAria?: string;
  readonly nextBlocked?: string;
  readonly incompleteAlert?: string;
  /** Título do lado nas perguntas de um papel só. */
  readonly singleRole?: string;
  readonly answered?: string;
  readonly pending?: string;
  readonly change?: string;
  readonly answer?: string;
  readonly sameAnswer?: string;
  readonly sameAnswerConfirmTitle?: string;
  /** Confirmação ao substituir a resposta do outro lado; aceita `{answer}`, `{primary}` e `{secondary}`. */
  readonly sameAnswerConfirmMessage?: string;
  /** Confirmação quando o outro lado está vazio; mesmos marcadores. */
  readonly sameAnswerFillMessage?: string;
  readonly sameAnswerConfirmYes?: string;
  /** Texto do botão de limpar, sem a tecla. */
  readonly clear?: string;
  readonly clearConfirmTitle?: string;
  readonly clearConfirmMessage?: string;
  readonly clearConfirmYes?: string;
  /** Aviso do lado que falta; `{role}` é o nome do papel. */
  readonly roleMissing?: string;
  /** Dica das perguntas com dois papéis; `{primary}` e `{secondary}` são os nomes. */
  readonly dualHint?: string;
  /** A mesma dica sem o `=`, para quando "usar a mesma resposta nos dois" está desligada. */
  readonly dualHintWithoutSame?: string;
  /** Início do nome acessível do ícone informativo. */
  readonly info?: string;
  /** Dica de atalho das perguntas de um papel na Simplificada. */
  readonly shortcutHintSimplified?: string;
  /** Dica de atalho das perguntas de dois papéis na Simplificada. */
  readonly dualHintSimplified?: string;
  /** Texto do link Pular. */
  readonly questionSkip?: string;
  /** Dica do link Pular. */
  readonly questionSkipHint?: string;
  /** Texto do link quando a pergunta já está pulada. */
  readonly questionSkipped?: string;
}

/** Rótulos padrão do preenchimento rápido, usados quando nenhum conjunto traduzido é informado. */
export const DEFAULT_QUICK_FILL_LABELS: Required<
  Omit<QuickFillLabels, 'prefilledBadge' | 'prefilledBadgeAria'>
> = {
  title: 'Preenchimento Rápido',
  prev: 'Anterior',
  next: 'Próximo',
  clearKey: 'Limpar (0)',
  shortcutHint:
    'Atalhos: teclas numéricas escolhem a resposta (repetir o número desmarca), 0 limpa a marcação e ↑/↓ navegam entre itens.',
  choiceHint:
    'Atalhos: teclas 1–{count} escolhem uma opção (repetir o número desmarca), 0 limpa a marcação e ↑/↓ navegam entre itens. Com o foco numa opção, as setas mudam de opção e Espaço marca ou desmarca.',
  multipleHint:
    'Atalhos: teclas 1–{count} marcam ou desmarcam opções, 0 limpa a marcação e ↑/↓ navegam entre itens.',
  textHint: 'Atalhos: fora do campo de texto, ↑/↓ navegam entre itens.',
  empty: 'Não há itens disponíveis para preenchimento rápido.',
  close: 'Fechar',
  nextBlocked: 'Responda esta pergunta para continuar.',
  incompleteAlert: 'Responda esta pergunta antes de avançar.',
  singleRole: 'Sua resposta',
  answered: 'Respondido',
  pending: 'Falta responder',
  change: 'Alterar',
  answer: 'Responder',
  sameAnswer: 'Usar a mesma resposta nos dois',
  sameAnswerConfirmTitle: 'Usar a mesma resposta nos dois?',
  sameAnswerConfirmMessage:
    'Isso vai aplicar "{answer}" em "{primary}" e em "{secondary}", substituindo a resposta do outro lado. Deseja continuar?',
  sameAnswerFillMessage:
    'Isso vai aplicar "{answer}" em "{primary}" e em "{secondary}". Deseja continuar?',
  sameAnswerConfirmYes: 'Sim, aplicar nos dois',
  clear: 'Limpar',
  clearConfirmTitle: 'Limpar esta resposta?',
  clearConfirmMessage: 'A resposta desta pergunta será apagada. Deseja continuar?',
  clearConfirmYes: 'Sim, limpar',
  roleMissing: 'Falta responder: {role}.',
  dualHint:
    'Atalhos: 1–6 respondem "{primary}" e Q W E R T Y respondem "{secondary}", em qualquer ordem. = usa a mesma resposta nos dois, repetir a tecla desmarca, 0 limpa os dois e ↑/↓ trocam de pergunta.',
  dualHintWithoutSame:
    'Atalhos: 1–6 respondem "{primary}" e Q W E R T Y respondem "{secondary}", em qualquer ordem. Repetir a tecla desmarca, 0 limpa os dois e ↑/↓ trocam de pergunta.',
  info: 'Informação',
  shortcutHintSimplified:
    'Atalhos: 1–3 respondem e avançam. S pula e avança, 0 limpa e ↑/↓ trocam de pergunta.',
  dualHintSimplified:
    'Atalhos: 1–3 respondem "{primary}" e Q W E respondem "{secondary}". S pula e avança, 0 limpa e ↑/↓ trocam de pergunta.',
  questionSkip: 'Pular',
  questionSkipHint: 'Marca "Não respondido" em toda a pergunta',
  questionSkipped: 'Pulada: não respondida',
};
