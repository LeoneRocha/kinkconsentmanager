/**
 * Catálogo de ícones do checklist, por tema: os tipos de pergunta, os papéis e um tema por grupo de perguntas.
 * O tema só organiza a escolha (editor de checklist); qualquer ícone vale em qualquer grupo ou pergunta.
 * O componente `role-icon` desenha cada um.
 */
export const CHECKLIST_ICON_CATALOG = {
  /** Tipos de pergunta. */
  questionTypes: ['single-choice', 'multiple-choice', 'text', 'scale'],
  /** Papéis. */
  roles: [
    'give',
    'receive',
    'dominant',
    'submissive',
    'self',
    'partner',
    'standing-give',
    'standing-receive',
    'give-symbol',
  ],
  /** Segurança, saúde e aftercare. */
  safety: [
    'shield',
    'care',
    'medical',
    'mind',
    'camera',
    'timer',
    'traffic-light',
    'stop',
    'agreement',
    'privacy',
    'identity',
  ],
  /** Materiais e instrumentos. */
  materials: ['link', 'tools'],
  /** Carinho e intimidade. */
  affection: [
    'guiding-touch',
    'open-hands',
    'hand-clasp',
    'heart',
    'massage',
    'kiss',
    'feather',
    'talk',
  ],
  /** Atos sexuais. */
  intimacy: ['fire', 'bed'],
  /** Atração e fantasia. */
  fantasy: ['star', 'dragon', 'magic'],
  /** Bondage e contenção. */
  bondage: [
    'leash',
    'collar-leash',
    'rope-tying',
    'bound-wrists',
    'bound-hands',
    'handcuffs',
    'key',
    'blindfold',
  ],
  /** Cenas e papéis. */
  scenes: ['theater', 'doctor', 'school', 'gavel'],
  /** Dominação e submissão. */
  power: [
    'kneeling',
    'kneeling-open',
    'collar-hands',
    'crown',
    'rules',
    'journal',
    'paw',
    'service',
  ],
  /** Fluidos corporais. */
  fluids: ['droplet', 'shower'],
  /** Grupo e exibição. */
  group: ['eye', 'group', 'crowd', 'anonymous'],
  /** Impacto. */
  impact: ['flogger', 'whip', 'paddle', 'touch-spark', 'fist'],
  /** Respiração e risco. */
  edge: ['lungs', 'wind', 'warning', 'waves'],
  /** Sensação e dor. */
  sensation: ['ice', 'bolt', 'heat'],
  /** Vestimenta e fetiche. */
  gear: ['shirt', 'shoes', 'gloves', 'mask', 'gem'],
} as const;

/** Tema do catálogo de ícones. */
export type ChecklistIconTheme = keyof typeof CHECKLIST_ICON_CATALOG;

/** Nome de um ícone do checklist. */
export type ChecklistIconName = (typeof CHECKLIST_ICON_CATALOG)[ChecklistIconTheme][number];

/** Nomes aceitos em `icons` de grupo ou de pergunta. */
export const CHECKLIST_ICON_NAMES: readonly ChecklistIconName[] =
  Object.values(CHECKLIST_ICON_CATALOG).flat();

/** Ícones de um grupo ou de uma pergunta: o do primeiro papel (ou da pergunta sem papéis) e o do segundo. */
export interface ChecklistIcons {
  readonly primary?: ChecklistIconName;
  readonly secondary?: ChecklistIconName;
}

/** Indica se o valor é um nome de ícone conhecido. */
export function isChecklistIconName(value: unknown): value is ChecklistIconName {
  return (CHECKLIST_ICON_NAMES as readonly unknown[]).includes(value);
}
