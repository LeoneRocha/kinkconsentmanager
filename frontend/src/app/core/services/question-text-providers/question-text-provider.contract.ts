import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

/** Origem configurada para os textos de pergunta, opção e grupo. */
export type QuestionTextProviderKind = 'i18n' | 'translation-service';

/** Campo textual do catálogo que pode ser resolvido pela `languageStringKey`. */
export type QuestionTextField =
  'groupTitle' | 'groupDescription' | 'questionLabel' | 'questionHelp' | 'optionLabel';

/** Parâmetros de interpolação aceitos pelos providers. */
export type QuestionTextParams = Record<string, string | number>;

/** Entidade do catálogo (grupo, pergunta ou opção) ou a própria `languageStringKey`. */
export type QuestionTextSubject = string | { readonly languageStringKey: string };

/**
 * Provider de textos do catálogo.
 * A chave recebida é a chave de texto qualificada (ex.: `groups.<languageStringKey>.title`),
 * montada por `buildQuestionTextKey`.
 */
export interface QuestionTextProvider {
  /** Origem de textos que este provider representa. */
  readonly kind: QuestionTextProviderKind;
  /** Leitura síncrona e reativa (lê os signals de idioma/revisão). `null` quando não há texto. */
  resolveSync(textKey: string, language: string, params?: QuestionTextParams): string | null;
  /** Leitura síncrona de um valor numérico (ex.: `groups.<key>.orderLanguage`), só no idioma pedido. Opcional. */
  resolveNumberSync?(textKey: string, language: string): number | null;
  /** Leitura assíncrona, para providers remotos futuros. */
  resolve(
    textKey: string,
    language: string,
    params?: QuestionTextParams,
  ): Observable<string | null>;
  /** Pré-carrega textos de providers remotos. Opcional. */
  preload?(textKeys: readonly string[], language: string): Observable<void>;
}

/** Providers disponíveis. Por padrão, apenas o `I18nQuestionTextProvider`. */
export const QUESTION_TEXT_PROVIDERS = new InjectionToken<readonly QuestionTextProvider[]>(
  'QUESTION_TEXT_PROVIDERS',
);

/** Fonte ativa de textos. Por padrão, `i18n`. */
export const QUESTION_TEXT_SOURCE = new InjectionToken<QuestionTextProviderKind>(
  'QUESTION_TEXT_SOURCE',
  { providedIn: 'root', factory: (): QuestionTextProviderKind => 'i18n' },
);

/** Idioma padrão da cadeia de fallback (igual ao `fallbackLang` do `provideTranslateService`). */
export const DEFAULT_QUESTION_TEXT_LANGUAGE = 'en-US';

/** Padrão da chave de texto qualificada para cada campo do catálogo. */
const FIELD_KEY_BUILDERS: Readonly<Record<QuestionTextField, (key: string) => string>> = {
  groupTitle: (key) => `groups.${key}.title`,
  groupDescription: (key) => `groups.${key}.description`,
  questionLabel: (key) => `items.${key}.label`,
  questionHelp: (key) => `items.${key}.tooltip`,
  optionLabel: (key) => `options.${key}`,
};

/** Campos que, sem tradução, caem para a própria `languageStringKey`; os demais voltam vazios. */
const FIELDS_FALLING_BACK_TO_KEY: ReadonlySet<QuestionTextField> = new Set<QuestionTextField>([
  'groupTitle',
  'questionLabel',
  'optionLabel',
]);

/** Monta a chave de texto qualificada a partir do campo e da `languageStringKey`. */
export function buildQuestionTextKey(field: QuestionTextField, languageStringKey: string): string {
  return FIELD_KEY_BUILDERS[field](languageStringKey);
}

/** Chave qualificada da ordem do grupo por idioma (`orderLanguage`). */
export function buildGroupOrderLanguageKey(languageStringKey: string): string {
  return `groups.${languageStringKey}.orderLanguage`;
}

/** Texto final quando nenhum provider resolveu: a chave (obrigatórios) ou vazio (opcionais). */
export function getQuestionTextFallback(
  field: QuestionTextField,
  languageStringKey: string,
): string {
  return FIELDS_FALLING_BACK_TO_KEY.has(field) ? languageStringKey : '';
}
