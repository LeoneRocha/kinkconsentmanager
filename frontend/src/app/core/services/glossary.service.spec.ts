import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { GlossaryCatalogSchema, SupportedGlossaryLanguage } from '../models/glossary.model';
import { GLOSSARY_CATALOG_PROVIDER, GlossaryCatalogProvider } from './glossary-catalog.provider';
import {
  GlossaryService,
  normalizeGlossarySearchText,
  resolveGlossaryInitialLetter,
} from './glossary.service';
import { I18nService } from './i18n.service';

const CATALOG_FIXTURE: GlossaryCatalogSchema = {
  schemaVersion: '1.0.0',
  updatedAt: '2026-12-26T21:40:00Z',
  defaultLanguage: 'pt-BR',
  supportedLanguages: ['pt-BR', 'en-US', 'es-ES'],
  categories: [
    {
      categoryId: 'cat-dynamics',
      categoryName: 'dynamics',
      sortOrder: 2,
      icon: 'fa-solid fa-arrows-left-right',
      languages: [
        { languageCode: 'pt-BR', name: 'Dinâmicas', description: 'Estruturas de poder.' },
        { languageCode: 'en-US', name: 'Dynamics', description: 'Power structures.' },
        { languageCode: 'es-ES', name: 'Dinámicas', description: 'Estructuras de poder.' },
      ],
    },
    {
      categoryId: 'cat-limits',
      categoryName: 'limits-and-negotiation',
      sortOrder: 1,
      icon: 'fa-solid fa-shield-halved',
      languages: [
        { languageCode: 'pt-BR', name: 'Limites', description: 'Acordos prévios.' },
        { languageCode: 'en-US', name: 'Limits', description: 'Pre-scene agreements.' },
        { languageCode: 'es-ES', name: 'Límites', description: 'Acuerdos previos.' },
      ],
    },
  ],
  terms: [
    {
      termId: 'term-gag',
      slug: 'gag',
      categoryId: 'cat-limits',
      categoryName: 'limits-and-negotiation',
      relatedChecklistUids: ['question_gag'],
      languages: [
        {
          languageCode: 'pt-BR',
          name: 'Mordaça (Gag)',
          description: 'Dispositivo colocado na boca.',
          aliases: ['Gagging'],
        },
        {
          languageCode: 'en-US',
          name: 'Gag',
          description: 'Device placed in or over the mouth.',
          aliases: ['Mouth restraint'],
        },
        {
          languageCode: 'es-ES',
          name: 'Mordaza (Gag)',
          description: 'Dispositivo colocado en la boca.',
        },
      ],
    },
    {
      termId: 'term-247',
      slug: 'twenty-four-seven',
      categoryId: 'cat-dynamics',
      categoryName: 'dynamics',
      languages: [
        {
          languageCode: 'pt-BR',
          name: '24/7 Dinâmica',
          description: 'Troca de poder contínua.',
          aliases: ['Always-on'],
        },
        {
          languageCode: 'en-US',
          name: '24/7 dynamic',
          description: 'Continuous power exchange.',
          aliases: ['Always-on dynamic'],
        },
        {
          languageCode: 'es-ES',
          name: 'Dinámica 24/7',
          description: 'Intercambio continuo de poder.',
        },
      ],
    },
    {
      termId: 'term-safeword',
      slug: 'safeword',
      categoryId: 'cat-limits',
      categoryName: 'limits-and-negotiation',
      relatedChecklistUids: ['question_safeword'],
      languages: [
        {
          languageCode: 'pt-BR',
          name: 'Álibi / Safeword',
          description: 'Palavra que interrompe a cena.',
          aliases: ['Safe word', 'Palavra de segurança'],
        },
        {
          languageCode: 'en-US',
          name: 'Safeword',
          description: 'Word that stops a scene.',
          aliases: ['Safe word'],
        },
        {
          languageCode: 'es-ES',
          name: 'Safeword',
          description: 'Palabra que detiene una escena.',
        },
      ],
    },
  ],
};

describe('GlossaryService', () => {
  let service: GlossaryService;
  let langSignal: ReturnType<typeof signal<SupportedGlossaryLanguage>>;
  let providerMock: jest.Mocked<GlossaryCatalogProvider>;

  beforeEach(() => {
    langSignal = signal<SupportedGlossaryLanguage>('pt-BR');
    providerMock = {
      loadCatalog: jest.fn(() => of(CATALOG_FIXTURE)),
    };

    TestBed.configureTestingModule({
      providers: [
        GlossaryService,
        { provide: GLOSSARY_CATALOG_PROVIDER, useValue: providerMock },
        { provide: I18nService, useValue: { currentLang: langSignal.asReadonly() } },
      ],
    });

    service = TestBed.inject(GlossaryService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: texto com acentos, espaços extras e inicial numérica.
  // Objetivo: normalizar a busca e resolver a letra do índice.
  it('should normalize search text removing accents and whitespace', () => {
    // Arrange
    const raw = '  Mordaça & Álibi  ';

    // Act
    const normalized = normalizeGlossarySearchText(raw);
    const accented = resolveGlossaryInitialLetter('Álibi');
    const numeric = resolveGlossaryInitialLetter('24/7 dynamic');

    // Assert
    expect(normalized).toBe('mordaca & alibi');
    expect(accented).toBe('A');
    expect(numeric).toBe('#');
  });

  // Cenário: carregamento do catálogo e ordenação alfabética conforme idioma ativo.
  // Objetivo: ordenar categorias por sortOrder e termos via Intl.Collator, reagindo à troca de idioma.
  it('should load catalog, sort categories and terms, and react to language changes', () => {
    // Arrange & Act
    service.loadCatalog();

    // Assert (pt-BR)
    expect(service.loaded()).toBe(true);
    expect(service.loading()).toBe(false);
    expect(service.error()).toBe(false);
    expect(service.categories().map((c) => c.categoryId)).toEqual(['cat-limits', 'cat-dynamics']);
    expect(service.allTerms().map((t) => t.slug)).toEqual(['twenty-four-seven', 'safeword', 'gag']);

    // Act (switch to en-US)
    langSignal.set('en-US');

    // Assert (en-US)
    expect(service.categories().map((c) => c.name)).toEqual(['Limits', 'Dynamics']);
    expect(service.allTerms().map((t) => t.name)).toEqual(['24/7 dynamic', 'Gag', 'Safeword']);
  });

  // Cenário: busca sem acentos e busca por alias.
  // Objetivo: encontrar "Mordaça (Gag)" com "mordaca" e "Álibi / Safeword" com "safe word".
  it('should filter terms without accents and match aliases', () => {
    // Arrange
    service.loadCatalog();

    // Act
    service.setSearchQuery('mordaca');

    // Assert
    expect(service.filteredTerms().map((t) => t.slug)).toEqual(['gag']);

    // Act
    service.setSearchQuery('safe word');

    // Assert
    expect(service.filteredTerms().map((t) => t.slug)).toEqual(['safeword']);
    expect(service.hasActiveFilters()).toBe(true);
  });

  // Cenário: combinação de categoria, letra inicial e contagem por categoria.
  // Objetivo: calcular availableLetters e categoryCounts corretamente e resetar filtros.
  it('should combine category and letter filters and compute counts and available letters', () => {
    // Arrange
    service.loadCatalog();

    // Assert initial counts
    expect(service.categoryCounts()).toEqual({
      'cat-limits': 2,
      'cat-dynamics': 1,
    });
    expect(service.availableLetters()).toEqual(new Set(['#', 'A', 'M']));

    // Act
    service.selectCategory('cat-limits');

    // Assert
    expect(service.availableLetters()).toEqual(new Set(['A', 'M']));

    // Act
    service.selectLetter('M');

    // Assert
    expect(service.filteredTerms().map((t) => t.slug)).toEqual(['gag']);

    // Act - switching to a category without letter 'M' clears the selected letter
    service.selectCategory('cat-dynamics');

    // Assert
    expect(service.selectedLetter()).toBeNull();
    expect(service.filteredTerms().map((t) => t.slug)).toEqual(['twenty-four-seven']);

    // Act
    service.resetFilters();

    // Assert
    expect(service.hasActiveFilters()).toBe(false);
    expect(service.filteredTerms()).toHaveLength(3);
  });

  // Cenário: consulta por slug (sem diferenciar caixa) e por uid do checklist.
  // Objetivo: localizar o termo relacionado e tratar entradas inexistentes.
  it('should find terms by slug and by related checklist uid', () => {
    // Arrange
    service.loadCatalog();

    // Act
    const found = service.findBySlug('GAG');
    const missing = service.findBySlug('non-existent');
    const byUid = service.findByChecklistUid('question_safeword');
    const byEmptyUid = service.findByChecklistUid('');

    // Assert
    expect(found?.termId).toBe('term-gag');
    expect(missing).toBeUndefined();
    expect(byUid.map((t) => t.slug)).toEqual(['safeword']);
    expect(byEmptyUid).toEqual([]);
  });

  // Cenário: falha do provedor seguida de nova tentativa.
  // Objetivo: sinalizar o erro e recuperar no reload.
  it('should set error signal when provider fails and allow reload', () => {
    // Arrange
    providerMock.loadCatalog.mockReturnValueOnce(throwError(() => new Error('Network fail')));

    // Act
    service.loadCatalog();

    // Assert
    expect(service.error()).toBe(true);
    expect(service.loading()).toBe(false);
    expect(service.loaded()).toBe(false);

    // Act
    service.loadCatalog(true);

    // Assert
    expect(service.error()).toBe(false);
    expect(service.loaded()).toBe(true);
  });

  // Cenário: busca ou categoria deixam a letra ativa sem termos.
  // Objetivo: ignorar a letra indisponível em vez de produzir lista vazia.
  it.each([
    ['search', () => service.setSearchQuery('safe word'), ['safeword']],
    ['category', () => service.selectCategory('cat-dynamics'), ['twenty-four-seven']],
  ])('should drop an unavailable letter after a %s change', (_kind, change, expected) => {
    // Arrange
    service.loadCatalog();
    service.selectLetter('M');

    // Act
    change();

    // Assert
    expect(service.selectedLetter()).toBeNull();
    expect(service.filteredTerms().map((t) => t.slug)).toEqual(expected);
  });

  // Cenário: troca de idioma remove a letra ativa dos nomes traduzidos.
  // Objetivo: exibir todos os termos e não contar a letra como filtro ativo.
  it('should drop an unavailable letter after a language change', () => {
    // Arrange
    service.loadCatalog();
    service.selectLetter('M');

    // Act
    langSignal.set('en-US');

    // Assert
    expect(service.selectedLetter()).toBeNull();
    expect(service.hasActiveFilters()).toBe(false);
    expect(service.filteredTerms()).toHaveLength(3);
  });

  // Cenário: termos sem tradução para o idioma ativo.
  // Objetivo: usar o idioma padrão, depois en-US e por fim a primeira entrada.
  it('should fall back to default, en-US and first entry when translation is missing', () => {
    // Arrange
    const [base] = CATALOG_FIXTURE.terms;
    const entry = (languageCode: SupportedGlossaryLanguage, name: string) => ({
      languageCode,
      name,
      description: name,
    });
    providerMock.loadCatalog.mockReturnValueOnce(
      of({
        ...CATALOG_FIXTURE,
        terms: [
          {
            ...base,
            termId: 'a',
            languages: [entry('en-US', 'A english'), entry('pt-BR', 'A padrão')],
          },
          { ...base, termId: 'b', languages: [entry('en-US', 'B english')] },
          { ...base, termId: 'c', languages: [entry('es-ES', 'C primero')] },
        ],
      }),
    );
    langSignal.set('es-ES');

    // Act
    service.loadCatalog();
    const names = service.allTerms().map((t) => t.name);

    // Assert
    expect(names).toEqual(['A padrão', 'B english', 'C primero']);
  });

  // Cenário: catálogo ainda não entregue pelo provedor.
  // Objetivo: manter loading até a resposta e ignorar chamadas repetidas.
  it('should expose loading while the catalog is pending', () => {
    // Arrange
    const pending$ = new Subject<GlossaryCatalogSchema>();
    providerMock.loadCatalog.mockReturnValueOnce(pending$);

    // Act
    service.loadCatalog();
    service.loadCatalog();

    // Assert
    expect(service.loading()).toBe(true);
    expect(service.loaded()).toBe(false);
    expect(providerMock.loadCatalog).toHaveBeenCalledTimes(1);

    // Act
    pending$.next(CATALOG_FIXTURE);
    pending$.complete();

    // Assert
    expect(service.loading()).toBe(false);
    expect(service.loaded()).toBe(true);
  });

  const groupedSlugs = () =>
    service.groupedTerms().map((g) => [g.category.name, g.terms.map((t) => t.slug)]);

  // Cenário: lista completa agrupada por categoria.
  // Objetivo: seguir o sortOrder das categorias e a ordem alfabética dos termos, com descrição.
  it('should group terms by category in sortOrder with alphabetical terms', () => {
    // Arrange
    service.loadCatalog();

    // Act
    const groups = service.groupedTerms();

    // Assert
    expect(groupedSlugs()).toEqual([
      ['Limites', ['safeword', 'gag']],
      ['Dinâmicas', ['twenty-four-seven']],
    ]);
    expect(groups[0].category.description).toBe('Acordos prévios.');
  });

  // Cenário: busca e letra deixam uma categoria sem resultados.
  // Objetivo: omitir a seção vazia e refletir os filtros nos grupos.
  it('should omit empty categories and reflect search and letter in the groups', () => {
    // Arrange
    service.loadCatalog();

    // Act
    service.setSearchQuery('poder');

    // Assert
    expect(groupedSlugs()).toEqual([['Dinâmicas', ['twenty-four-seven']]]);

    // Act
    service.resetFilters();
    service.selectLetter('M');

    // Assert
    expect(groupedSlugs()).toEqual([['Limites', ['gag']]]);

    // Act
    service.setSearchQuery('termo-inexistente');

    // Assert
    expect(service.groupedTerms()).toEqual([]);
  });

  // Cenário: troca de idioma.
  // Objetivo: traduzir os grupos e reordenar os termos pelo idioma ativo.
  it('should rebuild the groups on language change', () => {
    // Arrange
    service.loadCatalog();

    // Act
    langSignal.set('en-US');

    // Assert
    expect(groupedSlugs()).toEqual([
      ['Limits', ['gag', 'safeword']],
      ['Dynamics', ['twenty-four-seven']],
    ]);
  });
});
