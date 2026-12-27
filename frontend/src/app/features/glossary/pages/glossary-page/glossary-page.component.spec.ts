import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { GlossaryCatalogSchema } from '../../../../core/models/glossary.model';
import {
  GLOSSARY_CATALOG_PROVIDER,
  GlossaryCatalogProvider,
} from '../../../../core/services/glossary-catalog.provider';
import { GlossaryService } from '../../../../core/services/glossary.service';
import { GlossaryPageComponent } from './glossary-page.component';

const MOCK_CATALOG: GlossaryCatalogSchema = {
  schemaVersion: '1.0.0',
  updatedAt: '2026-12-26T21:40:00Z',
  defaultLanguage: 'pt-BR',
  supportedLanguages: ['pt-BR', 'en-US', 'es-ES'],
  categories: [
    {
      categoryId: 'cat-1',
      categoryName: 'impact-play',
      sortOrder: 1,
      icon: 'fa-solid fa-bolt',
      languages: [
        { languageCode: 'pt-BR', name: 'Impact Play', description: 'Práticas de impacto.' },
        { languageCode: 'en-US', name: 'Impact Play', description: 'Impact play.' },
        { languageCode: 'es-ES', name: 'Impact Play', description: 'Prácticas de impacto.' },
      ],
    },
  ],
  terms: [
    {
      termId: 'term-1',
      slug: 'cane',
      categoryId: 'cat-1',
      categoryName: 'impact-play',
      languages: [
        { languageCode: 'pt-BR', name: 'Vara (Cane)', description: 'Vara fina e flexível.' },
        { languageCode: 'en-US', name: 'Cane', description: 'Thin flexible rod.' },
        { languageCode: 'es-ES', name: 'Vara (Cane)', description: 'Vara fina y flexible.' },
      ],
    },
    {
      termId: 'term-2',
      slug: 'paddle',
      categoryId: 'cat-1',
      categoryName: 'impact-play',
      languages: [
        { languageCode: 'pt-BR', name: 'Palmatória (Paddle)', description: 'Instrumento plano.' },
        { languageCode: 'en-US', name: 'Paddle', description: 'Flat implement.' },
        { languageCode: 'es-ES', name: 'Pala (Paddle)', description: 'Instrumento plano.' },
      ],
    },
  ],
};

const GROUPED_CATALOG: GlossaryCatalogSchema = {
  ...MOCK_CATALOG,
  categories: [
    { ...MOCK_CATALOG.categories[0], sortOrder: 2 },
    {
      categoryId: 'cat-empty',
      categoryName: 'bondage',
      sortOrder: 0,
      languages: [{ languageCode: 'pt-BR', name: 'Bondage', description: 'Amarrações.' }],
    },
    {
      categoryId: 'cat-limits',
      categoryName: 'limits',
      sortOrder: 1,
      languages: [
        { languageCode: 'pt-BR', name: 'Limites', description: 'Acordos prévios.' },
        { languageCode: 'en-US', name: 'Limits', description: 'Agreements.' },
      ],
    },
  ],
  terms: [
    ...MOCK_CATALOG.terms,
    {
      termId: 'term-3',
      slug: 'safeword',
      categoryId: 'cat-limits',
      categoryName: 'limits',
      languages: [
        { languageCode: 'pt-BR', name: 'Safeword', description: 'Palavra que interrompe.' },
        { languageCode: 'en-US', name: 'Safeword', description: 'Stop word.' },
      ],
    },
  ],
};

describe('GlossaryPageComponent', () => {
  let fragment$: BehaviorSubject<string | null>;
  let providerMock: jest.Mocked<GlossaryCatalogProvider>;

  beforeEach(async () => {
    fragment$ = new BehaviorSubject<string | null>(null);
    providerMock = {
      loadCatalog: jest.fn(() => of(MOCK_CATALOG)),
    };

    await TestBed.configureTestingModule({
      imports: [GlossaryPageComponent],
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: GLOSSARY_CATALOG_PROVIDER, useValue: providerMock },
        {
          provide: ActivatedRoute,
          useValue: { fragment: fragment$.asObservable() },
        },
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        glossaryPageBadge: 'Guia educativo',
        glossaryPageTitle: 'Glossário',
        glossaryPageSubtitle: 'Definições claras.',
        glossaryTermsCountLabel: '{{count}} termos disponíveis',
        glossarySearchLabel: 'Buscar termo',
        glossarySearchPlaceholder: 'Buscar...',
        glossarySearchClear: 'Limpar',
        glossarySearchResultsCount: '{{count}} de {{total}}',
        glossarySearchResultsSingle: '1 de {{total}}',
        glossarySearchResultsAll: 'Todos os {{total}}',
        glossaryCategoriesAriaLabel: 'Categorias',
        glossaryAllCategories: 'Todas',
        glossaryAlphabetAriaLabel: 'Alfabeto',
        glossaryAllLetters: 'Todas',
        glossaryLetterAriaLabel: 'Letra {{letter}}',
        glossaryAliasesLabel: 'Aliases',
        glossaryCopyLink: 'Copiar link',
        glossaryLinkCopied: 'Link copiado',
        glossaryEmptyTitle: 'Nenhum termo encontrado',
        glossaryEmptyDescription: 'Limpe os filtros.',
        glossaryEmptyReset: 'Limpar filtros',
        glossaryErrorTitle: 'Erro ao carregar',
        glossaryErrorDescription: 'Tente novamente.',
        glossaryErrorRetry: 'Tentar novamente',
        glossaryLoadingLabel: 'Carregando...',
        glossaryReviewDate: 'Data da revisão: —',
        glossaryAiNotice: 'Conteúdo gerado por IA e ainda não revisado.',
        glossaryAiNoticeLabel: 'Aviso sobre o conteúdo',
      },
    });
  });

  let base: HTMLBaseElement;
  const originalScrollIntoView = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'scrollIntoView',
  );

  beforeEach(() => {
    // Reproduz o <base href="/"> do index.html e uma rota com estado no histórico.
    base = document.createElement('base');
    base.href = '/';
    document.head.appendChild(base);
    window.history.replaceState({ navigationId: 7 }, '', '/glossary');
  });

  afterEach(() => {
    base.remove();
    window.history.replaceState(null, '', '/');
    Reflect.deleteProperty(window.navigator, 'clipboard');
    if (originalScrollIntoView) {
      Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
    } else {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  function stubClipboard(writeText: jest.Mock): void {
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  }

  function stubScrollIntoView(): jest.Mock {
    const scrollIntoView = jest.fn();
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    return scrollIntoView;
  }

  async function renderPage() {
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  const copyButton = (root: HTMLElement) =>
    root.querySelector<HTMLButtonElement>('#term-cane [data-testid="glossary-card-copy"]')!;

  const flush = () => new Promise((resolve) => setTimeout(resolve));

  function typeSearch(root: HTMLElement, value: string): HTMLInputElement {
    const input = root.querySelector<HTMLInputElement>('[data-testid="glossary-search-input"]')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    return input;
  }

  // Cenário: copiar o link de um termo com sucesso em app com base href.
  // Objetivo: manter /glossary#slug, preservar history.state e só então indicar sucesso.
  it('should copy the term url, keep history state and show feedback', async () => {
    // Arrange
    const writeText = jest.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    const { fixture, root } = await renderPage();

    // Act
    copyButton(root).click();
    await flush();
    fixture.detectChanges();

    // Assert
    expect(window.location.pathname).toBe('/glossary');
    expect(window.location.hash).toBe('#cane');
    expect(window.history.state).toEqual({ navigationId: 7 });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/glossary#cane`);
    expect(copyButton(root).getAttribute('aria-label')).toBe('Link copiado');
  });

  // Cenário: escrita negada ou clipboard inexistente.
  // Objetivo: não sinalizar sucesso.
  it.each([
    ['rejected', () => stubClipboard(jest.fn().mockRejectedValue(new Error('denied')))],
    ['missing', () => undefined],
  ])('should not show copied feedback when clipboard is %s', async (_kind, arrange) => {
    // Arrange
    arrange();
    const { fixture, root } = await renderPage();

    // Act
    copyButton(root).click();
    await flush();
    fixture.detectChanges();

    // Assert
    expect(copyButton(root).getAttribute('aria-label')).toBe('Copiar link');
  });

  // Cenário: sair da página com busca e voltar depois.
  // Objetivo: não deixar o texto buscado visível em um aparelho compartilhado.
  it('should clear search and filters when leaving the page', async () => {
    // Arrange
    const { fixture, root } = await renderPage();
    const input = root.querySelector<HTMLInputElement>('input')!;
    input.value = 'cane';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const queryBefore = TestBed.inject(GlossaryService).searchQuery();

    // Act
    fixture.destroy();
    const reopened = await renderPage();

    // Assert
    expect(queryBefore).toBe('cane');
    expect(reopened.root.querySelector<HTMLInputElement>('input')?.value).toBe('');
    expect(TestBed.inject(GlossaryService).hasActiveFilters()).toBe(false);
  });

  // Cenário: componente destruído antes de a escrita terminar.
  // Objetivo: não agendar timer depois da destruição.
  it('should not schedule feedback when destroyed before the copy resolves', async () => {
    // Arrange
    let resolve!: () => void;
    stubClipboard(jest.fn(() => new Promise<void>((done) => (resolve = done))));
    const { fixture, root } = await renderPage();
    copyButton(root).click();
    fixture.destroy();
    const timerSpy = jest.spyOn(globalThis, 'setTimeout');

    // Act
    resolve();
    await Promise.resolve();
    await Promise.resolve();

    // Assert
    expect(timerSpy).not.toHaveBeenCalled();
  });

  // Cenário: limpar a busca pelo botão.
  // Objetivo: devolver o foco ao campo de busca.
  it('should focus the search input after clearing the search', async () => {
    // Arrange
    const { fixture, root } = await renderPage();
    document.body.appendChild(root);
    const input = typeSearch(root, 'cane');
    fixture.detectChanges();
    const clear = root.querySelector<HTMLButtonElement>('[data-testid="glossary-search-clear"]')!;
    clear.focus();

    // Act
    clear.click();
    fixture.detectChanges();

    // Assert
    expect(document.activeElement).toBe(input);
    root.remove();
  });

  // Cenário: redefinir filtros no estado vazio.
  // Objetivo: não deixar o foco cair no body.
  it('should focus the search input after resetting filters', async () => {
    // Arrange
    const { fixture, root } = await renderPage();
    document.body.appendChild(root);
    const input = typeSearch(root, 'termo-inexistente');
    fixture.detectChanges();
    const reset = root.querySelector<HTMLButtonElement>('[data-testid="glossary-empty-reset"]')!;
    reset.focus();

    // Act
    reset.click();
    fixture.detectChanges();

    // Assert
    expect(document.activeElement).toBe(input);
    root.remove();
  });

  // Cenário: lista agrupada com três categorias, uma delas sem termos.
  // Objetivo: uma seção por categoria com resultado, com h2, descrição, aria-labelledby e h3.
  it('should render one labelled section per category with terms', async () => {
    // Arrange
    providerMock.loadCatalog.mockReturnValueOnce(of(GROUPED_CATALOG));

    // Act
    const { root } = await renderPage();

    // Assert
    const sections = Array.from(root.querySelectorAll('[data-testid="glossary-category-section"]'));
    expect(sections.map((s) => s.querySelector('h2')?.textContent?.trim())).toEqual([
      'Limites',
      'Impact Play',
    ]);
    expect(sections.map((s) => s.querySelector('h2 + p')?.textContent?.trim())).toEqual([
      'Acordos prévios.',
      'Práticas de impacto.',
    ]);
    for (const section of sections) {
      expect(section.tagName).toBe('SECTION');
      expect(section.getAttribute('aria-labelledby')).toBe(section.querySelector('h2')?.id);
    }
    expect(Array.from(sections[1].querySelectorAll('h3')).map((h) => h.textContent)).toEqual([
      'Palmatória (Paddle)',
      'Vara (Cane)',
    ]);
  });

  // Cenário: busca e troca de idioma com a lista agrupada.
  // Objetivo: refletir resultados e traduções nas seções.
  it('should reflect search and language in the sections', async () => {
    // Arrange
    providerMock.loadCatalog.mockReturnValueOnce(of(GROUPED_CATALOG));
    const { fixture, root } = await renderPage();
    const headings = () =>
      Array.from(root.querySelectorAll('[data-testid="glossary-category-section"] h2')).map((h) =>
        h.textContent?.trim(),
      );

    // Act
    typeSearch(root, 'palavra');
    fixture.detectChanges();

    // Assert
    expect(headings()).toEqual(['Limites']);

    // Act
    typeSearch(root, '');
    TestBed.inject(TranslateService).use('en-US');
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    expect(headings()).toEqual(['Limits', 'Impact Play']);
  });

  // Cenário: deep link para um termo de uma seção do meio.
  // Objetivo: rolar e destacar o card correto.
  it('should scroll to a deep-linked term in a middle section', async () => {
    // Arrange
    const scrollIntoView = stubScrollIntoView();
    providerMock.loadCatalog.mockReturnValueOnce(
      of({
        ...GROUPED_CATALOG,
        categories: GROUPED_CATALOG.categories.map((category) =>
          category.categoryId === 'cat-empty' ? { ...category, sortOrder: 3 } : category,
        ),
        terms: [
          ...GROUPED_CATALOG.terms,
          { ...GROUPED_CATALOG.terms[0], termId: 'term-4', slug: 'rope', categoryId: 'cat-empty' },
        ],
      }),
    );
    fragment$.next('paddle');

    // Act
    const { fixture, root } = await renderPage();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    fixture.detectChanges();

    // Assert
    const sections = root.querySelectorAll('[data-testid="glossary-category-section"]');
    const target = root.querySelector('#term-paddle');
    expect(sections).toHaveLength(3);
    expect(sections[1].contains(target)).toBe(true);
    expect(scrollIntoView.mock.contexts[0]).toBe(target);
    expect(target?.classList.contains('glossary-card--highlighted')).toBe(true);
  });

  // Cenário: catálogo pendente.
  // Objetivo: exibir o carregamento sem lista nem aviso de revisão.
  it('should display the loading state while the catalog is pending', async () => {
    // Arrange
    providerMock.loadCatalog.mockReturnValueOnce(new Subject<GlossaryCatalogSchema>());
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    const root = fixture.nativeElement as HTMLElement;

    // Act
    fixture.detectChanges();

    // Assert
    expect(root.querySelector('[data-testid="glossary-loading"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="glossary-terms-grid"]')).toBeNull();
    expect(root.querySelector('[data-testid="glossary-review-notice"]')).toBeNull();
  });

  // Cenário: deep link aberto antes de o catálogo chegar.
  // Objetivo: rolar até o card quando os dados forem entregues.
  it('should scroll to the deep-linked term when data arrives later', async () => {
    // Arrange
    const scrollIntoView = stubScrollIntoView();
    const pending$ = new Subject<GlossaryCatalogSchema>();
    providerMock.loadCatalog.mockReturnValueOnce(pending$);
    fragment$.next('paddle');
    const { fixture, root } = await renderPage();

    // Act
    pending$.next(MOCK_CATALOG);
    pending$.complete();
    await fixture.whenStable();
    await new Promise((resolve) => requestAnimationFrame(resolve));

    // Assert
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(root.querySelector('#term-paddle'));
  });

  // Cenário: fragmento aponta para termo oculto pelo filtro ativo.
  // Objetivo: limpar os filtros e rolar até o card.
  it('should reset filters and scroll when the deep-linked term is hidden', async () => {
    // Arrange
    const scrollIntoView = stubScrollIntoView();
    const { fixture, root } = await renderPage();
    typeSearch(root, 'vara');
    fixture.detectChanges();

    // Act
    fragment$.next('paddle');
    await fixture.whenStable();
    await new Promise((resolve) => requestAnimationFrame(resolve));

    // Assert
    expect(root.querySelector('#term-paddle')).not.toBeNull();
    expect(scrollIntoView.mock.contexts[0]).toBe(root.querySelector('#term-paddle'));
  });

  // Cenário: carregamento bem-sucedido do catálogo e filtragem via busca.
  // Objetivo: renderizar cards e exibir empty state quando não há resultados.
  it('should render terms grid and handle search filtering to empty state', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    // Assert initial render
    expect(root.querySelectorAll('[data-testid="glossary-terms-grid"] article')).toHaveLength(2);
    expect(root.querySelector('[data-testid="glossary-total-count"]')?.textContent).toContain(
      '2 termos disponíveis',
    );

    // Act (search with no match)
    const searchInput = root.querySelector<HTMLInputElement>(
      '[data-testid="glossary-search-input"]',
    );
    searchInput!.value = 'termo-inexistente';
    searchInput!.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert empty state
    expect(root.querySelector('[data-testid="glossary-empty-state"]')).not.toBeNull();

    // Act (reset filters)
    root.querySelector<HTMLButtonElement>('[data-testid="glossary-empty-reset"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert restored
    expect(root.querySelectorAll('[data-testid="glossary-terms-grid"] article')).toHaveLength(2);
  });

  // Cenário: falha ao carregar catálogo e clique em Tentar novamente.
  // Objetivo: exibir estado de erro e recarregar o catálogo no retry.
  it('should display error state on failure and reload on retry', async () => {
    // Arrange
    providerMock.loadCatalog.mockReturnValueOnce(throwError(() => new Error('fail')));
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    // Assert error
    expect(root.querySelector('[data-testid="glossary-error"]')).not.toBeNull();

    // Act retry
    root.querySelector<HTMLButtonElement>('[data-testid="glossary-retry-btn"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert recovered
    expect(root.querySelector('[data-testid="glossary-error"]')).toBeNull();
    expect(root.querySelectorAll('[data-testid="glossary-terms-grid"] article')).toHaveLength(2);
  });

  // Cenário: catálogo carregado com termos listados.
  // Objetivo: exibir a data de revisão em branco e o aviso de IA após a lista.
  it('should display the review notice after the listed terms', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    const root = fixture.nativeElement as HTMLElement;

    // Act
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert
    const notice = root.querySelector('[data-testid="glossary-review-notice"]');
    expect(notice?.textContent).toContain('Data da revisão: —');
    expect(notice?.textContent).toContain('Conteúdo gerado por IA e ainda não revisado.');
    expect(notice?.previousElementSibling?.getAttribute('data-testid')).toBe('glossary-terms-grid');
    expect(notice?.nextElementSibling?.tagName).toBe('APP-BACK-TO-TOP');
  });

  // Cenário: glossário carregado.
  // Objetivo: exibir o aviso de IA com triângulo de alerta antes da busca e dos termos.
  it('should display the AI notice at the top of the loaded page', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    const root = fixture.nativeElement as HTMLElement;

    // Act
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert
    const notice = root.querySelector('[data-testid="glossary-ai-notice"]');
    expect(notice?.textContent).toContain('Conteúdo gerado por IA e ainda não revisado.');
    expect(notice?.getAttribute('aria-label')).toBe('Aviso sobre o conteúdo');
    expect(notice?.querySelector('.fa-triangle-exclamation')).not.toBeNull();
    expect(notice?.nextElementSibling?.classList).toContain('glossary-page__controls');
  });

  // Cenário: busca sem resultados exibe o estado vazio.
  // Objetivo: manter o aviso visível junto do estado vazio.
  it('should keep the review notice on the empty state', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const searchInput = root.querySelector<HTMLInputElement>(
      '[data-testid="glossary-search-input"]',
    );

    // Act
    searchInput!.value = 'termo-inexistente';
    searchInput!.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert
    expect(root.querySelector('[data-testid="glossary-empty-state"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="glossary-review-notice"]')).not.toBeNull();
  });

  // Cenário: falha ao carregar o catálogo.
  // Objetivo: não exibir o aviso de revisão no estado de erro.
  it('should not display the review notice on error state', async () => {
    // Arrange
    providerMock.loadCatalog.mockReturnValueOnce(throwError(() => new Error('fail')));
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    const root = fixture.nativeElement as HTMLElement;

    // Act
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert
    expect(root.querySelector('[data-testid="glossary-error"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="glossary-ai-notice"]')).toBeNull();
    expect(root.querySelector('[data-testid="glossary-review-notice"]')).toBeNull();
  });

  // Cenário: deep-link por fragmento `/glossary#cane`.
  // Objetivo: destacar o card do termo alvo.
  it('should highlight target term on route fragment deep-link', async () => {
    // Arrange
    jest.useFakeTimers();
    fragment$.next('cane');
    const fixture = TestBed.createComponent(GlossaryPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    // Assert highlighted
    expect(root.querySelector('#term-cane')?.classList.contains('glossary-card--highlighted')).toBe(
      true,
    );

    // Advance past highlight timer
    jest.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(root.querySelector('#term-cane')?.classList.contains('glossary-card--highlighted')).toBe(
      false,
    );
  });
});
