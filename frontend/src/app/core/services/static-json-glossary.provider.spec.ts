import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GlossaryCatalogSchema } from '../models/glossary.model';
import { GLOSSARY_CATALOG_URL, StaticJsonGlossaryProvider } from './static-json-glossary.provider';

const MOCK_CATALOG: GlossaryCatalogSchema = {
  schemaVersion: '1.0.0',
  updatedAt: '2026-12-26T21:40:00Z',
  defaultLanguage: 'pt-BR',
  supportedLanguages: ['pt-BR', 'en-US', 'es-ES'],
  categories: [
    {
      categoryId: '32d8e6a1-ba0d-4a6d-b93a-114b98536ad5',
      categoryName: 'impactplay',
      sortOrder: 1,
      languages: [
        { languageCode: 'pt-BR', name: 'Impact Play', description: 'Práticas de impacto.' },
        { languageCode: 'en-US', name: 'Impact Play', description: 'Impact practices.' },
        { languageCode: 'es-ES', name: 'Impact Play', description: 'Prácticas de impacto.' },
      ],
    },
  ],
  terms: [
    {
      termId: 'dd646f2f-cf67-4165-89c6-508d1b0db199',
      slug: 'cane',
      categoryId: '32d8e6a1-ba0d-4a6d-b93a-114b98536ad5',
      categoryName: 'impactplay',
      languages: [
        { languageCode: 'pt-BR', name: 'Vara (Cane)', description: 'Vara fina e flexível.' },
        { languageCode: 'en-US', name: 'Cane', description: 'A thin, flexible rod.' },
        { languageCode: 'es-ES', name: 'Vara (Cane)', description: 'Vara fina y flexible.' },
      ],
    },
  ],
};

describe('StaticJsonGlossaryProvider', () => {
  let provider: StaticJsonGlossaryProvider;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), StaticJsonGlossaryProvider],
    });
    provider = TestBed.inject(StaticJsonGlossaryProvider);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jest.restoreAllMocks();
  });

  // Cenário: múltiplas inscrições no catálogo.
  // Objetivo: disparar apenas uma requisição HTTP e compartilhar o resultado em cache.
  it('should perform a single HTTP request and cache the result with shareReplay', () => {
    // Arrange
    let firstResult: GlossaryCatalogSchema | undefined;
    let secondResult: GlossaryCatalogSchema | undefined;

    // Act
    provider.loadCatalog().subscribe((data) => (firstResult = data));
    provider.loadCatalog().subscribe((data) => (secondResult = data));

    const req = httpMock.expectOne(GLOSSARY_CATALOG_URL);
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_CATALOG);

    // Assert
    expect(firstResult).toEqual(MOCK_CATALOG);
    expect(secondResult).toEqual(MOCK_CATALOG);
  });

  // Cenário: erro HTTP seguido de nova tentativa.
  // Objetivo: limpar o cache na falha para permitir novo carregamento posterior.
  it('should clear cached observable on error and allow retrying', () => {
    // Arrange
    let firstError = false;
    let retryResult: GlossaryCatalogSchema | undefined;

    // Act
    provider.loadCatalog().subscribe({
      error: () => {
        firstError = true;
      },
    });
    httpMock
      .expectOne(GLOSSARY_CATALOG_URL)
      .flush('Server error', { status: 500, statusText: 'Internal Server Error' });

    provider.loadCatalog().subscribe((data) => (retryResult = data));
    httpMock.expectOne(GLOSSARY_CATALOG_URL).flush(MOCK_CATALOG);

    // Assert
    expect(firstError).toBe(true);
    expect(retryResult).toEqual(MOCK_CATALOG);
  });
});
