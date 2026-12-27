import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AccessibilityService, GlossaryService } from '../../../../core/services';
import { AppLoadingComponent } from '../../../../shared/components/app-loading';
import { BackToTopComponent } from '../../../../shared/components/back-to-top';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { GlossaryAlphabetNavComponent } from '../../components/glossary-alphabet-nav';
import { GlossaryCategoryFilterComponent } from '../../components/glossary-category-filter';
import { GlossaryEmptyStateComponent } from '../../components/glossary-empty-state';
import { GlossarySearchBarComponent } from '../../components/glossary-search-bar';
import { GlossaryTermCardComponent } from '../../components/glossary-term-card';

const HIGHLIGHT_DURATION_MS = 2800;
const COPIED_FEEDBACK_MS = 2000;

/**
 * Página pública do Glossário (`/glossary`).
 * Busca e filtros operam 100% em memória (zero rastreamento, sem expor texto de busca na URL).
 */
@Component({
  selector: 'app-glossary-page',
  imports: [
    SchemaTranslatePipe,
    AppLoadingComponent,
    BackToTopComponent,
    GlossarySearchBarComponent,
    GlossaryCategoryFilterComponent,
    GlossaryAlphabetNavComponent,
    GlossaryTermCardComponent,
    GlossaryEmptyStateComponent,
  ],
  templateUrl: './glossary-page.component.html',
  styleUrl: './glossary-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlossaryPageComponent implements OnInit {
  private readonly glossary = inject(GlossaryService);
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly accessibility = inject(AccessibilityService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly pendingFragment = signal<string | null>(null);
  private highlightTimer: ReturnType<typeof setTimeout> | null = null;
  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private isDestroyed = false;
  private readonly searchBar = viewChild(GlossarySearchBarComponent);

  protected readonly loading = this.glossary.loading;
  protected readonly error = this.glossary.error;
  protected readonly loaded = this.glossary.loaded;
  protected readonly categories = this.glossary.categories;
  protected readonly allTerms = this.glossary.allTerms;
  protected readonly filteredTerms = this.glossary.filteredTerms;
  protected readonly groupedTerms = this.glossary.groupedTerms;
  protected readonly availableLetters = this.glossary.availableLetters;
  protected readonly categoryCounts = this.glossary.categoryCounts;
  protected readonly searchQuery = this.glossary.searchQuery;
  protected readonly selectedCategoryId = this.glossary.selectedCategoryId;
  protected readonly selectedLetter = this.glossary.selectedLetter;
  protected readonly hasActiveFilters = this.glossary.hasActiveFilters;
  protected readonly reducedMotion = this.accessibility.reducedMotion;

  protected readonly highlightedSlug = signal<string | null>(null);
  protected readonly copiedSlug = signal<string | null>(null);

  constructor() {
    effect(() => {
      const fragment = this.pendingFragment();
      if (!fragment || !this.loaded()) {
        return;
      }
      this.pendingFragment.set(null);
      this.focusTermBySlug(fragment);
    });

    this.destroyRef.onDestroy(() => {
      this.isDestroyed = true;
      // Privacidade: a busca não reaparece ao voltar à página em um aparelho compartilhado.
      this.glossary.resetFilters();
      if (this.highlightTimer !== null) {
        clearTimeout(this.highlightTimer);
      }
      if (this.copiedTimer !== null) {
        clearTimeout(this.copiedTimer);
      }
    });
  }

  ngOnInit(): void {
    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fragment) => {
      if (fragment) {
        this.pendingFragment.set(fragment);
      }
    });
    this.glossary.loadCatalog();
  }

  protected onSearchChange(query: string): void {
    this.glossary.setSearchQuery(query);
  }

  protected onClearSearch(): void {
    this.glossary.setSearchQuery('');
    this.searchBar()?.focusInput();
  }

  protected onCategorySelect(categoryId: string | null): void {
    this.glossary.selectCategory(categoryId);
  }

  protected onLetterSelect(letter: string | null): void {
    this.glossary.selectLetter(letter);
  }

  protected onResetFilters(): void {
    this.glossary.resetFilters();
    // O botão do estado vazio sai do DOM; o foco volta ao campo de busca.
    this.searchBar()?.focusInput();
  }

  protected onRetry(): void {
    this.glossary.loadCatalog(true);
  }

  protected async onCopyTermLink(slug: string): Promise<void> {
    const view = this.document.defaultView;
    if (!view) {
      return;
    }
    // URL absoluta: um fragmento isolado seria resolvido contra o <base href>.
    const anchorUrl = `${view.location.origin}${view.location.pathname}#${slug}`;
    view.history.replaceState(view.history.state, '', anchorUrl);

    try {
      await view.navigator.clipboard.writeText(anchorUrl);
    } catch {
      // Clipboard indisponível ou negado: não sinaliza sucesso.
      return;
    }
    if (!this.isDestroyed) {
      this.showCopiedFeedback(slug);
    }
  }

  private showCopiedFeedback(slug: string): void {
    this.copiedSlug.set(slug);
    if (this.copiedTimer !== null) {
      clearTimeout(this.copiedTimer);
    }
    this.copiedTimer = setTimeout(() => {
      this.copiedSlug.set(null);
      this.copiedTimer = null;
    }, COPIED_FEEDBACK_MS);
  }

  private focusTermBySlug(rawFragment: string): void {
    const normalizedSlug = rawFragment
      .replace(/^term-/, '')
      .trim()
      .toLowerCase();
    const targetTerm = this.glossary.findBySlug(normalizedSlug);
    if (!targetTerm) {
      return;
    }

    // Se o termo alvo estiver oculto por filtros, limpa os filtros para garantir visibilidade.
    const isVisible = this.filteredTerms().some((term) => term.slug === targetTerm.slug);
    if (!isVisible) {
      this.glossary.resetFilters();
    }

    this.highlightedSlug.set(targetTerm.slug);
    if (this.highlightTimer !== null) {
      clearTimeout(this.highlightTimer);
    }
    this.highlightTimer = setTimeout(() => {
      this.highlightedSlug.set(null);
      this.highlightTimer = null;
    }, HIGHLIGHT_DURATION_MS);

    const view = this.document.defaultView;
    const scrollToCard = (): void => {
      const element = this.document.getElementById(`term-${targetTerm.slug}`);
      element?.scrollIntoView({
        behavior: this.reducedMotion() ? 'auto' : 'smooth',
        block: 'center',
      });
    };

    if (view && typeof view.requestAnimationFrame === 'function') {
      view.requestAnimationFrame(() => scrollToCard());
    } else {
      scrollToCard();
    }
  }
}
