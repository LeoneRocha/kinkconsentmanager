/** Nomes de ícone aceitos no catálogo (`icons` de grupo ou de pergunta); o componente `role-icon` desenha cada um. */
export const CHECKLIST_ICON_NAMES = [
  'give',
  'receive',
  'dominant',
  'submissive',
  'leash',
  'collar-leash',
  'flogger',
  'kneeling',
  'kneeling-open',
  'self',
  'partner',
  'shield',
  'care',
  'medical',
  'mind',
  'link',
  'tools',
  'camera',
  'timer',
  'eye',
] as const;

/** Nome de um ícone do checklist. */
export type ChecklistIconName = (typeof CHECKLIST_ICON_NAMES)[number];

/** Ícones de um grupo ou de uma pergunta: o do primeiro papel (ou da pergunta sem papéis) e o do segundo. */
export interface ChecklistIcons {
  readonly primary?: ChecklistIconName;
  readonly secondary?: ChecklistIconName;
}

/** Indica se o valor é um nome de ícone conhecido. */
export function isChecklistIconName(value: unknown): value is ChecklistIconName {
  return (CHECKLIST_ICON_NAMES as readonly unknown[]).includes(value);
}
