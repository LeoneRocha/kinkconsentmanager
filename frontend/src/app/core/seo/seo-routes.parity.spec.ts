import { Routes } from '@angular/router';
import { ABOUT_PAGE_ROUTES } from '../../features/info/pages/about-page/about-page.routes';
import { HELP_PAGE_ROUTES } from '../../features/info/pages/help-page/help-page.routes';
import { GLOSSARY_ROUTES } from '../../features/glossary/glossary.routes';
import { CONTACT_ROUTES } from '../../features/contact/contact.routes';
import { PRIVACY_PAGE_ROUTES } from '../../features/info/pages/privacy-page/privacy-page.routes';
import { TERMS_PAGE_ROUTES } from '../../features/info/pages/terms-page/terms-page.routes';
import { CHECKLIST_START_PAGE_ROUTES } from '../../features/checklist/pages/checklist-start-page/checklist-start-page.routes';
import { DOWNLOAD_ROUTES } from '../../features/download/download.routes';
import { LANDING_ROUTES } from '../../features/landing/landing.routes';
import { routes as appRoutes } from '../../app.routes';
import enUs from '../../../assets/i18n/pages/seo/en-US.json';
import esEs from '../../../assets/i18n/pages/seo/es-ES.json';
import ptBr from '../../../assets/i18n/pages/seo/pt-BR.json';
import { NOINDEX_ROUTE_DATA, PUBLIC_SEO_ROUTES, SEO_ROUTE_DATA_KEY } from './seo-routes.config';

const LEAF_ROUTES: Readonly<Record<string, Routes>> = {
  '/': LANDING_ROUTES,
  '/checklist': CHECKLIST_START_PAGE_ROUTES,
  '/about': ABOUT_PAGE_ROUTES,
  '/help': HELP_PAGE_ROUTES,
  '/glossary': GLOSSARY_ROUTES,
  '/contact': CONTACT_ROUTES,
  '/download': DOWNLOAD_ROUTES,
  '/privacy': PRIVACY_PAGE_ROUTES,
  '/terms': TERMS_PAGE_ROUTES,
};

const LOCALES: Readonly<Record<string, { ui: Record<string, string> }>> = {
  'pt-BR': ptBr,
  'en-US': enUs,
  'es-ES': esEs,
};

describe('SEO route data parity', () => {
  // Cenário: as 7 rotas do public-seo-routes.json.
  // Objetivo: cada uma tem uma rota folha com data.seo idêntico ao JSON.
  it('should mirror every indexable JSON route in the route data', () => {
    for (const route of PUBLIC_SEO_ROUTES.filter((r) => r.indexable)) {
      const leaf = LEAF_ROUTES[route.path]?.[0];
      expect(leaf).toBeDefined();
      expect(leaf?.data?.[SEO_ROUTE_DATA_KEY]).toEqual({
        indexable: true,
        path: route.path,
        titleKey: route.titleKey,
        descriptionKey: route.descriptionKey,
      });
    }
    expect(Object.keys(LEAF_ROUTES).sort()).toEqual(PUBLIC_SEO_ROUTES.map((r) => r.path).sort());
  });

  // Cenário: rotas privadas e utilitárias do app.routes.
  // Objetivo: marcadas como noindex no pai; nenhuma rota de nível raiz fica sem decisão de SEO.
  it('should mark private top-level routes as noindex', () => {
    const noindexPaths = [
      'dashboard',
      'signin',
      'sign_up',
      'auth/forgot-password',
      'auth/reset-password',
      'auth/activate',
      'checklist',
      'profile',
      'support/feedback',
      'terms/accept',
      'forbidden',
      'error',
      'not-found',
    ];
    for (const path of noindexPaths) {
      expect(appRoutes.find((r) => r.path === path)?.data).toEqual(NOINDEX_ROUTE_DATA);
    }
  });

  // Cenário: wildcard.
  // Objetivo: carrega a página 404 sem redirect e com noindex; nenhuma rota de status é indexável.
  it('should render the 404 page on the wildcard with noindex and no redirect', () => {
    const wildcard = appRoutes.find((r) => r.path === '**');
    expect(wildcard?.loadChildren).toBeDefined();
    expect(wildcard?.redirectTo).toBeUndefined();
    expect(wildcard?.data).toEqual(NOINDEX_ROUTE_DATA);
    const statusPaths = ['**', '/forbidden', '/error', '/not-found'];
    expect(PUBLIC_SEO_ROUTES.some((r) => statusPaths.includes(r.path))).toBe(false);
  });

  // Cenário: title e description de cada rota indexável.
  // Objetivo: existem nos 3 idiomas e respeitam 50-60 / 140-160 caracteres.
  it.each(Object.keys(LOCALES))('should have sized titles and descriptions in %s', (lang) => {
    for (const route of PUBLIC_SEO_ROUTES.filter((r) => r.indexable)) {
      const title = LOCALES[lang].ui[route.titleKey];
      const description = LOCALES[lang].ui[route.descriptionKey];
      expect(title?.length).toBeGreaterThanOrEqual(50);
      expect(title?.length).toBeLessThanOrEqual(60);
      expect(description?.length).toBeGreaterThanOrEqual(140);
      expect(description?.length).toBeLessThanOrEqual(160);
      expect(`${title}${description}`).not.toMatch(/kinksheet/i);
    }
  });
});
