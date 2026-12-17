import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { indexableRouteData, NOINDEX_ROUTE_DATA } from '../seo/seo-routes.config';
import { I18nService } from './i18n.service';
import { ROBOTS_DEFAULT_CONTENT, ROBOTS_NOINDEX_CONTENT, SEO_SITE_URL } from './seo-meta.service';
import { SeoRouteListener } from './seo-route.listener';
import { SeoTitleStrategy } from './seo-title.strategy';

@Component({ template: '' })
class DummyComponent {}

const SITE = 'https://example.test';

describe('SeoRouteListener', () => {
  let router: Router;
  let meta: Meta;
  let translate: TranslateService;

  const content = (selector: string): string | undefined => meta.getTag(selector)?.content;
  const canonicals = (): NodeListOf<Element> =>
    document.head.querySelectorAll('link[rel="canonical"]');

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: SEO_SITE_URL, useValue: SITE },
        provideRouter([
          { path: 'about', component: DummyComponent, data: indexableRouteData('/about') },
          {
            path: 'privacidade',
            component: DummyComponent,
            data: indexableRouteData('/privacy'),
          },
          { path: 'signin', component: DummyComponent, data: NOINDEX_ROUTE_DATA },
          { path: 'untagged', component: DummyComponent },
        ]),
        { provide: TitleStrategy, useExisting: SeoTitleStrategy },
      ],
    });
    translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        seoAboutTitle: 'Sobre PT',
        seoAboutDescription: 'Descrição PT',
        seoPrivacyTitle: 'Priv',
      },
    });
    translate.setTranslation('en-US', {
      ui: { seoAboutTitle: 'About EN', seoAboutDescription: 'Description EN' },
    });
    TestBed.inject(I18nService);
    meta = TestBed.inject(Meta);
    meta.updateTag({ name: 'robots', content: ROBOTS_DEFAULT_CONTENT });
    router = TestBed.inject(Router);
    TestBed.inject(SeoRouteListener);
  });

  afterEach(() => {
    meta.removeTag('name="robots"');
    canonicals().forEach((link) => link.remove());
    localStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: navegação para rota indexável com data.seo.
  // Objetivo: aplicar description, canonical absoluto, og:url e og:locale do idioma ativo.
  it('should apply meta on NavigationEnd for an indexable route', async () => {
    await router.navigateByUrl('/about?x=1#top');

    expect(content('name="description"')).toBe('Descrição PT');
    expect(content('property="og:title"')).toBe('Sobre PT');
    expect(content('property="og:url"')).toBe(`${SITE}/about`);
    expect(content('property="og:locale"')).toBe('pt_BR');
    expect(canonicals()[0].getAttribute('href')).toBe(`${SITE}/about`);
    expect(content('name="robots"')).toBe(ROBOTS_DEFAULT_CONTENT);
  });

  // Cenário: alias em português da política de privacidade.
  // Objetivo: canonical aponta para /privacy, sem noindex.
  it('should canonicalize aliases to the main path without noindex', async () => {
    await router.navigateByUrl('/privacidade');

    expect(canonicals()[0].getAttribute('href')).toBe(`${SITE}/privacy`);
    expect(content('name="robots"')).toBe(ROBOTS_DEFAULT_CONTENT);
  });

  // Cenário: rota noindex e rota sem data.seo.
  // Objetivo: noindex e sem canonical em ambos (padrão conservador).
  it('should apply noindex and drop the canonical for non-indexable and untagged routes', async () => {
    await router.navigateByUrl('/about');
    await router.navigateByUrl('/signin');
    expect(content('name="robots"')).toBe(ROBOTS_NOINDEX_CONTENT);
    expect(canonicals()).toHaveLength(0);

    await router.navigateByUrl('/about');
    await router.navigateByUrl('/untagged');
    expect(content('name="robots"')).toBe(ROBOTS_NOINDEX_CONTENT);
    expect(canonicals()).toHaveLength(0);
  });

  // Cenário: troca de idioma com a rota indexável aberta.
  // Objetivo: description, og:title e og:locale acompanham o idioma sem nova navegação.
  it('should reapply meta when the language changes', async () => {
    await router.navigateByUrl('/about');

    TestBed.inject(I18nService).setLanguage('en-US');
    TestBed.tick();

    expect(content('name="description"')).toBe('Description EN');
    expect(content('property="og:title"')).toBe('About EN');
    expect(content('property="og:locale"')).toBe('en_US');
    expect(document.documentElement.lang).toBe('en-US');
  });
});
