import { Component, DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import {
  ROBOTS_DEFAULT_CONTENT,
  ROBOTS_NOINDEX_CONTENT,
  SEO_SITE_URL,
  SeoMetaService,
} from './seo-meta.service';

@Component({ selector: 'app-seo-host', template: '' })
class SeoHostComponent {
  constructor(seo: SeoMetaService) {
    seo.applyNoIndex();
  }
}

describe('SeoMetaService', () => {
  let service: SeoMetaService;
  let meta: Meta;

  const robots = (): string | undefined => meta.getTag('name="robots"')?.content;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    meta = TestBed.inject(Meta);
    meta.updateTag({ name: 'robots', content: ROBOTS_DEFAULT_CONTENT });
    service = TestBed.inject(SeoMetaService);
  });

  afterEach(() => {
    meta.removeTag('name="robots"');
    jest.restoreAllMocks();
  });

  // Cenário: tag robots do index.html com "index, follow".
  // Objetivo: aplicar noindex e depois restaurar o valor original.
  it('should apply noindex and restore the original robots value', () => {
    service.setNoIndex();
    expect(robots()).toBe(ROBOTS_NOINDEX_CONTENT);

    service.restoreRobots();
    expect(robots()).toBe(ROBOTS_DEFAULT_CONTENT);
  });

  // Cenário: setNoIndex chamado duas vezes seguidas.
  // Objetivo: não sobrescrever o valor original por "noindex" e restaurar o correto.
  it('should keep the first original value when noindex is applied twice', () => {
    service.setNoIndex();
    service.setNoIndex();
    service.restoreRobots();

    expect(robots()).toBe(ROBOTS_DEFAULT_CONTENT);
  });

  // Cenário: tag robots ausente ao aplicar noindex.
  // Objetivo: restaurar para o padrão "index, follow".
  it('should fall back to the default value when the robots tag is missing', () => {
    meta.removeTag('name="robots"');

    service.setNoIndex();
    service.restoreRobots();

    expect(robots()).toBe(ROBOTS_DEFAULT_CONTENT);
  });

  // Cenário: restoreRobots sem noindex aplicado.
  // Objetivo: não alterar a tag existente.
  it('should not change the robots tag when restore is called without noindex', () => {
    meta.updateTag({ name: 'robots', content: 'index, nofollow' });

    service.restoreRobots();

    expect(robots()).toBe('index, nofollow');
  });

  // Cenário: applyNoIndex com DestroyRef explícito.
  // Objetivo: manter noindex enquanto vivo e restaurar ao destruir.
  it('should restore robots when the provided DestroyRef is destroyed', () => {
    let destroyCallback: (() => void) | undefined;
    const destroyRef = {
      onDestroy: (callback: () => void) => {
        destroyCallback = callback;
        return () => undefined;
      },
    } as unknown as DestroyRef;

    service.applyNoIndex(destroyRef);
    expect(robots()).toBe(ROBOTS_NOINDEX_CONTENT);

    destroyCallback?.();
    expect(robots()).toBe(ROBOTS_DEFAULT_CONTENT);
  });

  // Cenário: componente que chama applyNoIndex no construtor.
  // Objetivo: não deixar noindex depois do destroy do componente.
  it('should not leave noindex after the component is destroyed', () => {
    const fixture = TestBed.createComponent(SeoHostComponent);
    expect(robots()).toBe(ROBOTS_NOINDEX_CONTENT);

    fixture.destroy();

    expect(robots()).toBe(ROBOTS_DEFAULT_CONTENT);
  });
});

describe('SeoMetaService.update', () => {
  const SITE = 'https://example.test';
  let service: SeoMetaService;
  let meta: Meta;

  const content = (selector: string): string | undefined => meta.getTag(selector)?.content;
  const canonicals = (): NodeListOf<Element> =>
    document.head.querySelectorAll('link[rel="canonical"]');
  const baseUpdate = {
    title: 'Título',
    description: 'Descrição',
    path: '/about',
    indexable: true,
    lang: 'pt-BR',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SEO_SITE_URL, useValue: `${SITE}/` }],
    });
    meta = TestBed.inject(Meta);
    meta.updateTag({ name: 'robots', content: ROBOTS_DEFAULT_CONTENT });
    service = TestBed.inject(SeoMetaService);
  });

  afterEach(() => {
    [
      'name="robots"',
      'name="description"',
      'property="og:url"',
      'property="og:title"',
      'property="og:description"',
      'property="og:image"',
      'property="og:locale"',
      'name="twitter:title"',
      'name="twitter:description"',
      'name="twitter:image"',
    ].forEach((selector) => meta.removeTag(selector));
    while (meta.getTag('property="og:locale:alternate"')) {
      meta.removeTag('property="og:locale:alternate"');
    }
    canonicals().forEach((link) => link.remove());
    jest.restoreAllMocks();
  });

  // Cenário: página indexável com URL base com barra final.
  // Objetivo: canonical, og:url e imagens absolutos, sem query nem hash.
  it('should set absolute canonical, og:url and social images', () => {
    service.update(baseUpdate);

    expect(canonicals()).toHaveLength(1);
    expect(canonicals()[0].getAttribute('href')).toBe(`${SITE}/about`);
    expect(content('property="og:url"')).toBe(`${SITE}/about`);
    expect(content('property="og:image"')).toBe(`${SITE}/og-image.png`);
    expect(content('name="twitter:image"')).toBe(`${SITE}/og-image.png`);
    expect(content('name="description"')).toBe('Descrição');
    expect(content('property="og:title"')).toBe('Título');
    expect(content('name="twitter:title"')).toBe('Título');
    expect(content('name="twitter:description"')).toBe('Descrição');
    expect(content('name="robots"')).toBe(ROBOTS_DEFAULT_CONTENT);
  });

  // Cenário: atualizações repetidas em rotas e idiomas diferentes.
  // Objetivo: nunca duplicar canonical nem og:locale:alternate.
  it('should not duplicate tags across repeated updates', () => {
    service.update(baseUpdate);
    service.update({ ...baseUpdate, path: '/help', lang: 'en-US' });

    expect(canonicals()).toHaveLength(1);
    expect(canonicals()[0].getAttribute('href')).toBe(`${SITE}/help`);
    expect(meta.getTags('property="og:title"')).toHaveLength(1);
    expect(content('property="og:locale"')).toBe('en_US');
    expect(meta.getTags('property="og:locale:alternate"').map((t) => t.content)).toEqual([
      'pt_BR',
      'es_ES',
    ]);
  });

  // Cenário: página noindex após uma indexável.
  // Objetivo: remover o canonical e aplicar noindex.
  it('should remove the canonical and apply noindex for non-indexable pages', () => {
    service.update(baseUpdate);
    service.update({ ...baseUpdate, path: '/signin', indexable: false });

    expect(canonicals()).toHaveLength(0);
    expect(content('name="robots"')).toBe(ROBOTS_NOINDEX_CONTENT);
  });

  // Cenário: volta a uma página indexável após noindex.
  // Objetivo: restaurar robots e recriar o canonical.
  it('should restore robots and canonical when returning to an indexable page', () => {
    service.update({ ...baseUpdate, indexable: false });
    service.update(baseUpdate);

    expect(content('name="robots"')).toBe(ROBOTS_DEFAULT_CONTENT);
    expect(canonicals()).toHaveLength(1);
  });

  // Cenário: description nula.
  // Objetivo: manter a description existente.
  it('should keep the current description when none is provided', () => {
    service.update(baseUpdate);
    service.update({ ...baseUpdate, description: null });

    expect(content('name="description"')).toBe('Descrição');
  });

  // Cenário: index.html com description própria e rota noindex (description nula) após uma rota indexável.
  // Objetivo: voltar description e og:description ao valor original do index.html.
  it('should restore the original index.html descriptions when none is provided', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: SEO_SITE_URL, useValue: `${SITE}/` }],
    });
    meta = TestBed.inject(Meta);
    meta.updateTag({ name: 'description', content: 'Original' });
    meta.updateTag({ property: 'og:description', content: 'Original OG' });
    const fresh = TestBed.inject(SeoMetaService);

    fresh.update(baseUpdate);
    expect(content('name="description"')).toBe('Descrição');
    fresh.update({ ...baseUpdate, description: null, indexable: false });

    expect(content('name="description"')).toBe('Original');
    expect(content('property="og:description"')).toBe('Original OG');
  });
});
