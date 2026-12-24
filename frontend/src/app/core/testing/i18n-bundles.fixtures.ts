import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  DEFAULT_TRANSLATE_RESOURCE_SOURCES,
  mergeTranslationObjects,
} from '../services/composite-translate.loader';

/**
 * Helpers de teste para carregar os bundles reais de i18n (`assets/i18n`) direto do disco,
 * sem rede. Usados pelos specs de integridade do catálogo e dos textos de pergunta.
 */

/** Tradução de um par de papéis. */
export interface RoleTranslation {
  readonly primary: string;
  readonly secondary?: string;
  readonly primaryPhrase?: string;
  readonly secondaryPhrase?: string;
}

/** Tradução de um grupo do catálogo. */
export interface GroupTranslation {
  readonly title: string;
  readonly description: string;
  /** Ordem do grupo no idioma; ausente = vale o `order` do catálogo. */
  readonly orderLanguage?: number;
}

/** Tradução de uma pergunta do catálogo. */
export interface ItemTranslation {
  readonly label: string;
  readonly tooltip: string;
}

/** Dicionário de traduções de um idioma, já mesclado. */
export interface TranslationDictionary {
  readonly ui: Readonly<Record<string, string>>;
  readonly roles: Readonly<Record<string, RoleTranslation>>;
  readonly participantRoles: Readonly<Record<string, string>>;
  readonly scales: Readonly<Record<string, string>>;
  readonly groups: Readonly<Record<string, GroupTranslation>>;
  readonly items: Readonly<Record<string, ItemTranslation>>;
  readonly options: Readonly<Record<string, string>>;
}

/** Pacote de um idioma: módulos de UI, grupos, perguntas e o dicionário resultante. */
export interface LocaleBundle {
  readonly lang: string;
  readonly modules: readonly Record<string, unknown>[];
  readonly groups: Record<string, unknown>;
  readonly questions: Record<string, unknown>;
  readonly mergedUi: Record<string, unknown>;
  readonly dict: TranslationDictionary;
}

/** Diretório raiz dos bundles reais de i18n. */
export const I18N_ROOT_DIR = path.resolve(__dirname, '../../../assets/i18n');
/** Idiomas cobertos pelos bundles. */
export const SUPPORTED_I18N_LOCALES = ['pt-BR', 'en-US', 'es-ES'] as const;

/** Lê e interpreta um JSON de i18n relativo à raiz dos bundles. */
function readLocaleJson(relativePath: string): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(path.join(I18N_ROOT_DIR, relativePath), 'utf8')) as Record<
    string,
    unknown
  >;
}

/** Resolve o caminho de um módulo de i18n a partir do prefixo, do sufixo e do idioma. */
export function resolveModularI18nPath(prefix: string, suffix: string, lang: string): string {
  const relativeFolder = prefix.replace(/^\.\/assets\/i18n\//, '');
  return path.join(I18N_ROOT_DIR, relativeFolder, `${lang}${suffix}`);
}

/** Lê do disco todos os módulos de UI do idioma. */
function loadModularUiDictionaries(lang: string): readonly Record<string, unknown>[] {
  return DEFAULT_TRANSLATE_RESOURCE_SOURCES.map((source) => {
    const filePath = resolveModularI18nPath(source.prefix, source.suffix, lang);
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
  });
}

/** Carrega do disco o pacote completo do idioma: módulos de UI, grupos e perguntas mesclados. */
export function loadLocaleBundle(lang: string): LocaleBundle {
  const modules = loadModularUiDictionaries(lang);
  const groups = readLocaleJson(path.join('questions', 'groups', `${lang}.json`));
  const questions = readLocaleJson(path.join('questions', `${lang}.json`));
  const mergedUi = mergeTranslationObjects(modules) as Record<string, unknown>;
  const dict = {
    ...mergedUi,
    ...groups,
    ...questions,
  } as unknown as TranslationDictionary;
  return { lang, modules, groups, questions, mergedUi, dict };
}
