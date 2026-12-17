import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { indexableRouteData } from '../seo/seo-routes.config';
import { I18nService } from './i18n.service';
import { SeoTitleStrategy } from './seo-title.strategy';

@Component({ template: '' })
class DummyComponent {}

const STATIC_TITLE = 'Título estático — Kink Consent Manager';

describe('SeoTitleStrategy', () => {
  let router: Router;
  let title: Title;
  let translate: TranslateService;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        provideRouter([
          {
            path: 'about',
            component: DummyComponent,
            title: STATIC_TITLE,
            data: indexableRouteData('/about'),
          },
          { path: 'plain', component: DummyComponent, title: STATIC_TITLE },
        ]),
        { provide: TitleStrategy, useExisting: SeoTitleStrategy },
      ],
    });
    translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', { ui: { seoAboutTitle: 'Sobre — PT' } });
    translate.setTranslation('en-US', { ui: { seoAboutTitle: 'About — EN' } });
    TestBed.inject(I18nService);
    router = TestBed.inject(Router);
    title = TestBed.inject(Title);
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: rota com data.seo e chave traduzida.
  // Objetivo: usar o title do i18n em vez do title estático.
  it('should use the localized title when the route has data.seo', async () => {
    await router.navigateByUrl('/about');

    expect(title.getTitle()).toBe('Sobre — PT');
  });

  // Cenário: rota sem data.seo.
  // Objetivo: manter o title estático da rota como fallback.
  it('should fall back to the static route title without data.seo', async () => {
    await router.navigateByUrl('/plain');

    expect(title.getTitle()).toBe(STATIC_TITLE);
  });

  // Cenário: chave sem tradução carregada.
  // Objetivo: não exibir a chave crua; usa o title estático.
  it('should fall back to the static title when the key is not translated', async () => {
    translate.setTranslation('pt-BR', { ui: {} });
    translate.setTranslation('en-US', { ui: {} });
    await router.navigateByUrl('/about');

    expect(title.getTitle()).toBe(STATIC_TITLE);
  });

  // Cenário: troca de idioma depois da navegação.
  // Objetivo: o title acompanha o idioma ativo.
  it('should update the title when the language changes', async () => {
    await router.navigateByUrl('/about');

    TestBed.inject(I18nService).setLanguage('en-US');
    TestBed.tick();

    expect(title.getTitle()).toBe('About — EN');
  });
});
