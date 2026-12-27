import { SupportedLanguage } from './checklist-answer.model';

/** Idiomas suportados no catálogo do Glossário. */
export type SupportedGlossaryLanguage = SupportedLanguage;

/** Nível educativo opcional de atenção/risco da prática. */
export type GlossaryRiskLevel = 'standard' | 'elevated' | 'high';

/** Texto localizado de uma categoria ou termo no catálogo do Glossário. */
export interface GlossaryLocalizedText {
  readonly languageCode: SupportedGlossaryLanguage;
  readonly name: string;
  readonly description: string;
  readonly aliases?: readonly string[];
}

/** Estrutura bruta de categoria no contrato `glossary-v1.json` / API futura. */
export interface GlossaryCategorySchema {
  readonly categoryId: string;
  readonly categoryName: string;
  readonly sortOrder: number;
  readonly icon?: string;
  readonly languages: readonly GlossaryLocalizedText[];
}

/** Estrutura bruta de termo no contrato `glossary-v1.json` / API futura. */
export interface GlossaryTermSchema {
  readonly termId: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly relatedChecklistUids?: readonly string[];
  readonly riskLevel?: GlossaryRiskLevel;
  readonly languages: readonly GlossaryLocalizedText[];
}

/** Contrato raiz do catálogo do Glossário (Fase 1 JSON estático e Fase 2 API REST). */
export interface GlossaryCatalogSchema {
  readonly schemaVersion: string;
  readonly updatedAt: string;
  readonly defaultLanguage: SupportedGlossaryLanguage;
  readonly supportedLanguages: readonly SupportedGlossaryLanguage[];
  readonly categories: readonly GlossaryCategorySchema[];
  readonly terms: readonly GlossaryTermSchema[];
}

/** ViewModel de categoria resolvido para o idioma ativo. */
export interface LocalizedGlossaryCategory {
  readonly categoryId: string;
  readonly categoryName: string;
  readonly sortOrder: number;
  readonly icon?: string;
  readonly name: string;
  readonly description: string;
}

/** ViewModel de termo resolvido para o idioma ativo, com índices pré-computados para busca. */
export interface LocalizedGlossaryTerm {
  readonly termId: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly relatedChecklistUids: readonly string[];
  readonly riskLevel?: GlossaryRiskLevel;
  readonly name: string;
  readonly description: string;
  readonly aliases: readonly string[];
  readonly initialLetter: string;
  readonly normalizedSearchText: string;
}

/** Seção da lista: categoria e os termos visíveis dela. */
export interface GlossaryTermGroup {
  readonly category: LocalizedGlossaryCategory;
  readonly terms: readonly LocalizedGlossaryTerm[];
}
