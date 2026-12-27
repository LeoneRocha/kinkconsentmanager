import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TranslationObject } from '@ngx-translate/core';
import { of } from 'rxjs';
import {
  IQuestionTranslationsRepository,
  QUESTION_TRANSLATIONS_REPOSITORY_TOKEN,
} from '../repositories';
import {
  CompositeTranslateLoader,
  DEFAULT_TRANSLATE_RESOURCE_SOURCES,
  TRANSLATE_RESOURCE_SOURCES,
  mergeTranslationObjects,
} from './composite-translate.loader';

describe('CompositeTranslateLoader', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    jest.restoreAllMocks();
  });

  // Cenário: Um dos JSONs de tradução responde 404.
  // Objetivo: Os demais arquivos carregam e o idioma não é derrubado (arquivo faltante vira vazio).
  it('should keep the language when one translation file returns 404', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        CompositeTranslateLoader,
        {
          provide: TRANSLATE_RESOURCE_SOURCES,
          useValue: [
            { prefix: './assets/i18n/common/', suffix: '.json' },
            { prefix: './assets/i18n/pages/landing/', suffix: '.json' },
          ],
        },
        {
          provide: QUESTION_TRANSLATIONS_REPOSITORY_TOKEN,
          useValue: {
            getQuestionTranslations: () =>
              of({ supportedLanguages: [], groups: {}, items: {}, options: {} }),
          } as unknown as IQuestionTranslationsRepository,
        },
      ],
    });
    const loader = TestBed.inject(CompositeTranslateLoader);
    const httpMock = TestBed.inject(HttpTestingController);
    let result: TranslationObject | undefined;

    loader.getTranslation('pt-BR').subscribe((translations) => {
      result = translations;
    });
    httpMock.expectOne('./assets/i18n/common/pt-BR.json').flush({ ui: { title: 'KCM' } });
    httpMock
      .expectOne('./assets/i18n/pages/landing/pt-BR.json')
      .flush('missing', { status: 404, statusText: 'Not Found' });

    expect((result as { ui?: { title?: string } }).ui?.title).toBe('KCM');
    httpMock.verify();
  });

  // Cenário: Carregamento paralelo dos dicionários base (UI/estrutura) e do provider padrão de grupos e questões.
  // Objetivo: Garantir que todos os arquivos isolados sejam requisitados e mesclados em um único TranslationObject.
  it('should fetch base i18n and isolated groups/questions via default repository and merge them', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), CompositeTranslateLoader],
    });

    const loader = TestBed.inject(CompositeTranslateLoader);
    const httpMock = TestBed.inject(HttpTestingController);

    let result: TranslationObject | undefined;
    loader.getTranslation('pt-BR').subscribe((translations) => {
      result = translations;
    });

    const baseRequests = DEFAULT_TRANSLATE_RESOURCE_SOURCES.map((source) =>
      httpMock.expectOne(`${source.prefix}pt-BR${source.suffix}`),
    );
    const groupsReq = httpMock.expectOne('./assets/i18n/questions/groups/pt-BR.json');
    const questionsReq = httpMock.expectOne('./assets/i18n/questions/pt-BR.json');

    for (const req of baseRequests) {
      expect(req.request.method).toBe('GET');
      if (req.request.url === './assets/i18n/common/pt-BR.json') {
        req.flush({ ui: { title: 'Kink Consent Manager' } });
      } else if (req.request.url === './assets/i18n/pages/dashboard/pt-BR.json') {
        req.flush({ ui: { dashboardTitle: 'Painel Inicial' } });
      } else {
        req.flush({ ui: {} });
      }
    }
    expect(groupsReq.request.method).toBe('GET');
    expect(questionsReq.request.method).toBe('GET');

    groupsReq.flush({
      groups: {
        grp_safety_health: {
          title: 'Segurança',
          description: 'Cuidados essenciais.',
        },
      },
    });
    questionsReq.flush({
      items: {
        item_safeword_system: {
          label: 'Sistema de Safeword',
          tooltip: 'Escolha o mecanismo principal.',
        },
      },
      options: {
        opt_sw_traffic_light: 'Semáforo',
      },
    });

    httpMock.verify();
    expect(result).toEqual({
      ui: { title: 'Kink Consent Manager', dashboardTitle: 'Painel Inicial' },
      groups: {
        grp_safety_health: {
          title: 'Segurança',
          description: 'Cuidados essenciais.',
        },
      },
      options: { opt_sw_traffic_light: 'Semáforo' },
      items: {
        item_safeword_system: {
          label: 'Sistema de Safeword',
          tooltip: 'Escolha o mecanismo principal.',
        },
      },
    });
  });

  // Cenário: Substituição do provider de questões por repositório customizado (ex.: API de modelo personalizado).
  // Objetivo: Garantir que basta trocar QUESTION_TRANSLATIONS_REPOSITORY_TOKEN sem acessar arquivos locais de grupos ou questões.
  it('should merge groups and items from a custom injected IQuestionTranslationsRepository provider without requesting static files', () => {
    const customRepo: IQuestionTranslationsRepository = {
      getQuestionTranslations: jest.fn(() =>
        of({
          sourceKind: 'custom_template' as const,
          templateId: 'tpl-api-1',
          supportedLanguages: ['pt-BR'] as const,
          groups: {
            grp_api_1: {
              title: 'Grupo vindo da API',
              description: 'Descrição de grupo customizado.',
            },
          },
          items: {
            item_api_1: {
              label: 'Questão vinda da API',
              tooltip: 'Descrição carregada por provider customizado.',
            },
          },
          options: {
            opt_api_1: 'Opção vinda da API',
          },
        }),
      ),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        CompositeTranslateLoader,
        { provide: QUESTION_TRANSLATIONS_REPOSITORY_TOKEN, useValue: customRepo },
      ],
    });

    const loader = TestBed.inject(CompositeTranslateLoader);
    const httpMock = TestBed.inject(HttpTestingController);

    let result: TranslationObject | undefined;
    loader.getTranslation('pt-BR').subscribe((translations) => {
      result = translations;
    });

    const baseRequests = DEFAULT_TRANSLATE_RESOURCE_SOURCES.map((source) =>
      httpMock.expectOne(`${source.prefix}pt-BR${source.suffix}`),
    );
    httpMock.expectNone('./assets/i18n/questions/groups/pt-BR.json');
    httpMock.expectNone('./assets/i18n/questions/pt-BR.json');
    for (const req of baseRequests) {
      if (req.request.url === './assets/i18n/common/pt-BR.json') {
        req.flush({ ui: { title: 'Kink Consent Manager' } });
      } else {
        req.flush({ ui: {} });
      }
    }

    httpMock.verify();
    expect(result).toEqual({
      ui: { title: 'Kink Consent Manager' },
      groups: {
        grp_api_1: {
          title: 'Grupo vindo da API',
          description: 'Descrição de grupo customizado.',
        },
      },
      items: {
        item_api_1: {
          label: 'Questão vinda da API',
          tooltip: 'Descrição carregada por provider customizado.',
        },
      },
      options: {
        opt_api_1: 'Opção vinda da API',
      },
    });
  });

  // Cenário: Lista vazia de fontes base combinada com provider de grupos/questões e mergeTranslationObjects.
  // Objetivo: Garantir que o loader retorne `groups`, `items` e `options` mesmo sem fontes base e mescle dicionários sem mutação.
  it('should still return groups and question items when base sources are empty and merge dictionaries cleanly', () => {
    const customRepo: IQuestionTranslationsRepository = {
      getQuestionTranslations: jest.fn(() =>
        of({
          sourceKind: 'default' as const,
          templateId: 'default-v1',
          supportedLanguages: ['en-US'] as const,
          groups: {
            grp_1: { title: 'G1', description: 'GD1' },
          },
          items: {
            item_1: { label: 'Q1', tooltip: 'D1' },
          },
          options: {
            opt_1: 'O1',
          },
        }),
      ),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        CompositeTranslateLoader,
        { provide: TRANSLATE_RESOURCE_SOURCES, useValue: [] },
        { provide: QUESTION_TRANSLATIONS_REPOSITORY_TOKEN, useValue: customRepo },
      ],
    });

    const loader = TestBed.inject(CompositeTranslateLoader);
    const httpMock = TestBed.inject(HttpTestingController);

    let result: TranslationObject | undefined;
    loader.getTranslation('en-US').subscribe((translations) => {
      result = translations;
    });

    httpMock.verify();
    expect(result).toEqual({
      groups: {
        grp_1: { title: 'G1', description: 'GD1' },
      },
      items: {
        item_1: { label: 'Q1', tooltip: 'D1' },
      },
      options: {
        opt_1: 'O1',
      },
    });

    const merged = mergeTranslationObjects([
      { ui: { title: 'A', subtitle: 'Sub' } },
      { ui: { title: 'B' }, items: { item_1: { label: 'Q1', tooltip: 'D1' } } },
    ]);
    expect(merged).toEqual({
      ui: { title: 'B', subtitle: 'Sub' },
      items: { item_1: { label: 'Q1', tooltip: 'D1' } },
    });
  });

  // Cenário: namespace de páginas de status registrado nas fontes padrão.
  // Objetivo: garantir que pages/status entra no carregamento composto.
  it('should register the pages/status namespace in the default sources', () => {
    expect(DEFAULT_TRANSLATE_RESOURCE_SOURCES).toContainEqual({
      prefix: './assets/i18n/pages/status/',
      suffix: '.json',
    });
  });

  // Cenário: namespace do loading e do mascote registrado logo após o common.
  // Objetivo: garantir que loading-mascot entra no carregamento inicial.
  it('should register the loading-mascot namespace right after common', () => {
    expect(DEFAULT_TRANSLATE_RESOURCE_SOURCES[1]).toEqual({
      prefix: './assets/i18n/loading-mascot/',
      suffix: '.json',
    });
  });

  // Cenário: namespace de SEO (title e description por rota) registrado nas fontes padrão.
  // Objetivo: garantir que pages/seo entra no carregamento composto.
  it('should register the pages/seo namespace in the default sources', () => {
    expect(DEFAULT_TRANSLATE_RESOURCE_SOURCES).toContainEqual({
      prefix: './assets/i18n/pages/seo/',
      suffix: '.json',
    });
  });

  // Cenário: namespace do Glossário registrado nas fontes padrão.
  // Objetivo: garantir que pages/glossary entra no carregamento composto.
  it('should register the pages/glossary namespace in the default sources', () => {
    expect(DEFAULT_TRANSLATE_RESOURCE_SOURCES).toContainEqual({
      prefix: './assets/i18n/pages/glossary/',
      suffix: '.json',
    });
  });
});
