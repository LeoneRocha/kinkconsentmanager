import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize, take } from 'rxjs';
import {
  GlossaryCatalogSchema,
  GlossaryLocalizedText,
  GlossaryTermGroup,
  LocalizedGlossaryCategory,
  LocalizedGlossaryTerm,
  SupportedGlossaryLanguage,
} from '../models/glossary.model';
import { GLOSSARY_CATALOG_PROVIDER } from './glossary-catalog.provider';
import { I18nService } from './i18n.service';

/** Normaliza texto para busca sem acentos, case-insensitive e sem espaços extras. */
export function normalizeGlossarySearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Resolve a letra inicial para o índice A–Z (`#` para números ou símbolos). */
export function resolveGlossaryInitialLetter(name: string): string {
  const normalized = normalizeGlossarySearchText(name);
  const firstChar = normalized.charAt(0).toUpperCase();
  return /^[A-Z]$/.test(firstChar) ? firstChar : '#';
}

function resolveLocalizedEntry(
  entries: readonly GlossaryLocalizedText[],
  activeLanguage: SupportedGlossaryLanguage,
  defaultLanguage: SupportedGlossaryLanguage,
): GlossaryLocalizedText {
  return (
    entries.find((item) => item.languageCode === activeLanguage) ??
    entries.find((item) => item.languageCode === defaultLanguage) ??
    entries.find((item) => item.languageCode === 'en-US') ??
    entries[0]
  );
}

/**
 * Serviço de estado reativo (Signals) e busca 100% client-side do Glossário.
 * Nenhum termo digitado é enviado para rede, logs ou URL.
 */
@Injectable({ providedIn: 'root' })
export class GlossaryService {
  private readonly provider = inject(GLOSSARY_CATALOG_PROVIDER);
  private readonly i18n = inject(I18nService);

  private readonly catalogSignal = signal<GlossaryCatalogSchema | null>(null);
  private readonly loadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<boolean>(false);
  private readonly searchQuerySignal = signal<string>('');
  private readonly selectedCategoryIdSignal = signal<string | null>(null);
  private readonly selectedLetterSignal = signal<string | null>(null);

  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly loaded = computed<boolean>(() => this.catalogSignal() !== null);
  readonly searchQuery = this.searchQuerySignal.asReadonly();
  readonly selectedCategoryId = this.selectedCategoryIdSignal.asReadonly();

  readonly categories = computed<readonly LocalizedGlossaryCategory[]>(() => {
    const catalog = this.catalogSignal();
    if (!catalog) {
      return [];
    }
    const activeLang = this.i18n.currentLang();
    return [...catalog.categories]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((category) => {
        const localized = resolveLocalizedEntry(
          category.languages,
          activeLang,
          catalog.defaultLanguage,
        );
        return {
          categoryId: category.categoryId,
          categoryName: category.categoryName,
          sortOrder: category.sortOrder,
          ...(category.icon ? { icon: category.icon } : {}),
          name: localized.name,
          description: localized.description,
        };
      });
  });

  readonly allTerms = computed<readonly LocalizedGlossaryTerm[]>(() => {
    const catalog = this.catalogSignal();
    if (!catalog) {
      return [];
    }
    const activeLang = this.i18n.currentLang();
    const collator = new Intl.Collator(activeLang, { sensitivity: 'base' });

    return catalog.terms
      .map((term) => {
        const localized = resolveLocalizedEntry(
          term.languages,
          activeLang,
          catalog.defaultLanguage,
        );
        const aliases = localized.aliases ?? [];
        const searchBlob = [localized.name, localized.description, ...aliases]
          .map(normalizeGlossarySearchText)
          .join(' ');
        return {
          termId: term.termId,
          slug: term.slug,
          categoryId: term.categoryId,
          categoryName: term.categoryName,
          relatedChecklistUids: term.relatedChecklistUids ?? [],
          ...(term.riskLevel ? { riskLevel: term.riskLevel } : {}),
          name: localized.name,
          description: localized.description,
          aliases,
          initialLetter: resolveGlossaryInitialLetter(localized.name),
          normalizedSearchText: searchBlob,
        };
      })
      .sort((a, b) => collator.compare(a.name, b.name));
  });

  private readonly termsMatchingQuery = computed<readonly LocalizedGlossaryTerm[]>(() => {
    const normalizedQuery = normalizeGlossarySearchText(this.searchQuerySignal());
    const terms = this.allTerms();
    if (!normalizedQuery) {
      return terms;
    }
    return terms.filter((term) => term.normalizedSearchText.includes(normalizedQuery));
  });

  private readonly termsMatchingQueryAndCategory = computed<readonly LocalizedGlossaryTerm[]>(
    () => {
      const categoryId = this.selectedCategoryIdSignal();
      const terms = this.termsMatchingQuery();
      if (!categoryId) {
        return terms;
      }
      return terms.filter((term) => term.categoryId === categoryId);
    },
  );

  readonly availableLetters = computed<ReadonlySet<string>>(() => {
    const letters = new Set<string>();
    for (const term of this.termsMatchingQueryAndCategory()) {
      letters.add(term.initialLetter);
    }
    return letters;
  });

  /** Letra ativa somente se houver termos para ela no recorte de busca e categoria. */
  private readonly effectiveLetter = computed<string | null>(() => {
    const letter = this.selectedLetterSignal();
    return letter && this.availableLetters().has(letter) ? letter : null;
  });

  readonly selectedLetter = this.effectiveLetter;

  readonly filteredTerms = computed<readonly LocalizedGlossaryTerm[]>(() => {
    const letter = this.effectiveLetter();
    const terms = this.termsMatchingQueryAndCategory();
    if (!letter) {
      return terms;
    }
    return terms.filter((term) => term.initialLetter === letter);
  });

  /** Termos filtrados em seções por categoria (ordem de `sortOrder`), sem categorias vazias. */
  readonly groupedTerms = computed<readonly GlossaryTermGroup[]>(() => {
    const terms = this.filteredTerms();
    return this.categories()
      .map((category) => ({
        category,
        terms: terms.filter((term) => term.categoryId === category.categoryId),
      }))
      .filter((group) => group.terms.length > 0);
  });

  readonly categoryCounts = computed<Readonly<Record<string, number>>>(() => {
    const counts: Record<string, number> = {};
    for (const category of this.categories()) {
      counts[category.categoryId] = 0;
    }
    for (const term of this.termsMatchingQuery()) {
      counts[term.categoryId] = (counts[term.categoryId] ?? 0) + 1;
    }
    return counts;
  });

  readonly hasActiveFilters = computed<boolean>(
    () =>
      this.searchQuerySignal().trim().length > 0 ||
      this.selectedCategoryIdSignal() !== null ||
      this.effectiveLetter() !== null,
  );

  /** Carrega o catálogo do Glossário usando o provedor injetado. */
  loadCatalog(forceReload = false): void {
    if (this.loadingSignal() || (this.catalogSignal() !== null && !forceReload)) {
      return;
    }
    this.loadingSignal.set(true);
    this.errorSignal.set(false);

    this.provider
      .loadCatalog()
      .pipe(
        take(1),
        finalize(() => this.loadingSignal.set(false)),
      )
      .subscribe({
        next: (catalog) => {
          this.catalogSignal.set(catalog);
        },
        error: () => {
          this.errorSignal.set(true);
        },
      });
  }

  /** Atualiza o texto de busca livre (mantido somente em memória). */
  setSearchQuery(query: string): void {
    this.searchQuerySignal.set(query);
  }

  /** Seleciona ou limpa o filtro de categoria. */
  selectCategory(categoryId: string | null): void {
    this.selectedCategoryIdSignal.set(categoryId);
  }

  /** Seleciona ou limpa o filtro por letra inicial. */
  selectLetter(letter: string | null): void {
    this.selectedLetterSignal.set(letter);
  }

  /** Limpa busca, categoria e letra inicial. */
  resetFilters(): void {
    this.searchQuerySignal.set('');
    this.selectedCategoryIdSignal.set(null);
    this.selectedLetterSignal.set(null);
  }

  /** Localiza um termo pelo seu slug (útil para deep-link `#slug`). */
  findBySlug(slug: string): LocalizedGlossaryTerm | undefined {
    const normalizedSlug = slug.trim().toLowerCase();
    return this.allTerms().find((term) => term.slug.toLowerCase() === normalizedSlug);
  }

  /** Localiza termos associados a uma questão do checklist (preparado para Fase 1.5). */
  findByChecklistUid(questionUid: string): readonly LocalizedGlossaryTerm[] {
    if (!questionUid) {
      return [];
    }
    return this.allTerms().filter((term) => term.relatedChecklistUids.includes(questionUid));
  }
}
