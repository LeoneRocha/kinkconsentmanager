import { RawEnumValue } from './checklist-catalog.raw.model';
import { ChecklistItemOriginType } from './enums/checklist-item-origin-type';
import { ChecklistOptOutType } from './enums/checklist-opt-out-type';
import { ChecklistReviewStatusType } from './enums/checklist-review-status-type';
import { ChecklistVersionType } from './enums/checklist-version-type';
import { ChecklistScaleLevelType } from './enums/checklist-scale-level-type';
import { ChecklistViewModeType } from './enums/checklist-view-mode-type';

/** Campo da resposta que guarda a escala de um papel. */
export type ScaleField = 'primaryScale' | 'secondaryScale';

/** Idiomas suportados pela interface e pelos rascunhos. */
export type SupportedLanguage = 'pt-BR' | 'en-US' | 'es-ES';

/** Lista dos idiomas suportados, na ordem de exibição. */
export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['pt-BR', 'en-US', 'es-ES'];
/** Modos de visualização do preenchimento do checklist. */
export type ChecklistViewMode = 'stepper' | 'classic' | 'full' | 'quick_fill';

/** Modo de preenchimento escolhido e o instante da escolha (ISO UTC), sincronizados pela conta. */
export interface ChecklistViewModePreference {
  readonly mode: ChecklistViewMode;
  readonly updatedAt: string;
}

/** Valor reservado da opção "outro", que não possui UID de opção. */
export const OTHER_OPTION_VALUE = '__other__' as const;

/** Tamanho máximo do texto de "outro" quando a pergunta não define `maxLength`. */
export const DEFAULT_OTHER_TEXT_MAX_LENGTH = 120;

/**
 * Resposta de uma pergunta. O estado interno é chaveado pelo ID legado; os campos de UID, `origin` e
 * `reviewStatus` são opcionais, então dados legados (sem eles) continuam válidos.
 */
export interface ItemResponseValue {
  readonly questionUid?: string;
  readonly legacyId?: string;
  readonly primaryScale?: ChecklistScaleLevelType;
  readonly secondaryScale?: ChecklistScaleLevelType;
  /** Valor de `primaryScale` que não pertence ao mapa de escalas; nunca é enviado à API. */
  readonly rawPrimaryScale?: RawEnumValue;
  /** Valor de `secondaryScale` que não pertence ao mapa de escalas; nunca é enviado à API. */
  readonly rawSecondaryScale?: RawEnumValue;
  readonly selectedOption?: string;
  readonly selectedOptionUid?: string;
  readonly selectedOptions?: readonly string[];
  /** Alinhado por índice a `selectedOptions`; `null` marca opção sem UID (por exemplo, `__other__`). */
  readonly selectedOptionUids?: readonly (string | null)[];
  readonly otherText?: string;
  readonly customText?: string;
  /**
   * Recusa em pergunta sem escala ("Não se aplica" = 0 é válido): quando presente, não há opção nem texto.
   * Nunca testar por valor falsy.
   */
  readonly optOut?: ChecklistOptOutType;
  /** Valor de `optOut` fora do mapa; nunca é enviado à API. */
  readonly rawOptOut?: RawEnumValue;
  /** Origem da resposta: pergunta do catálogo base (0) ou personalizada (1). */
  readonly origin?: ChecklistItemOriginType;
  /** Valor de `origin` fora do mapa; nunca é enviado à API. */
  readonly rawOrigin?: RawEnumValue;
  /** Situação de revisão: `Prefilled` (0) veio do perfil e ainda não foi confirmada; `Reviewed` (1) já foi. */
  readonly reviewStatus?: ChecklistReviewStatusType;
  /** Valor de `reviewStatus` fora do mapa; nunca é enviado à API. */
  readonly rawReviewStatus?: RawEnumValue;
}

/** Versão do payload de respostas (`answersJson`) trocado com a API (enumeradores numéricos). */
export const ANSWERS_PAYLOAD_FORMAT_VERSION = 3 as const;

/** Payload v3 da API: respostas chaveadas por `questionUid`, com enumeradores numéricos; `__other__` vai como string em `selectedOptionUids`. */
export interface ChecklistAnswersPayload {
  readonly formatVersion: typeof ANSWERS_PAYLOAD_FORMAT_VERSION;
  readonly answers: Readonly<Record<string, ItemResponseValue>>;
  /** Modo de preenchimento (número de `ChecklistViewModeType`); anda junto com `viewModeUpdatedAt`. */
  readonly viewMode?: ChecklistViewModeType;
  readonly viewModeUpdatedAt?: string;
}

/** Estado do checklist em memória: respostas, navegação, busca e data da última alteração. */
export interface ChecklistState {
  readonly schemaVersion: string;
  readonly answers: Readonly<Record<string, ItemResponseValue>>;
  readonly viewMode: ChecklistViewMode;
  /** Instante (ISO) em que o modo foi escolhido; ausente em escolhas antigas ou no modo padrão. */
  readonly viewModeUpdatedAt?: string | null;
  readonly activeCategoryIndex: number;
  /** UID do grupo ativo; o índice só é usado como fallback. */
  readonly activeGroupUid?: string | null;
  readonly searchQuery: string;
  readonly lastUpdatedAt: string | null;
}

/**
 * Resposta do rascunho JSON portátil. O mapa de respostas continua chaveado pelo ID legado; o formato 2
 * acrescenta o par UID + ID legado da pergunta e o UID das opções escolhidas (D-20).
 */
export type DraftAnswerEntry = ItemResponseValue;

/** Formato do rascunho JSON exportado: 3 (enumeradores numéricos); 1 (sem UIDs) e 2 (strings) só são importados. */
export const DRAFT_FORMAT_VERSION = 3;

/** Rascunho JSON portátil exportado e importado pelo usuário. */
export interface ChecklistDraft {
  /** Ausente em rascunhos antigos (formato 1). */
  readonly formatVersion?: number;
  readonly schemaVersion: string;
  readonly exportedAt: string;
  readonly language: SupportedLanguage;
  /** Versão do checklist; ausente em rascunhos antigos (equivale a Mínima), sempre gravada na exportação. */
  readonly versionType?: ChecklistVersionType;
  readonly answers: Readonly<Record<string, DraftAnswerEntry>>;
}

/** Resultado da validação de um rascunho importado, com os erros encontrados e o rascunho quando válido. */
export interface DraftValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly draft?: ChecklistDraft;
}
