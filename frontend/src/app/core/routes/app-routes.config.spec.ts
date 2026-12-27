import { routes } from '../../app.routes';
import { CHECKLIST_ROUTES } from '../../features/checklist/checklist.routes';
import { checklistFillGuard } from '../../features/checklist/guards';
import { CHECKLIST_PAGE_ROUTES } from '../../features/checklist/pages/checklist-page';
import { CHECKLIST_START_PAGE_ROUTES } from '../../features/checklist/pages/checklist-start-page';
import { DASHBOARD_ROUTES } from '../../features/dashboard/dashboard.routes';
import { ACTIVATE_ACCOUNT_PAGE_ROUTES } from '../../features/dashboard/pages/activate-account-page';
import { DASHBOARD_PAGE_ROUTES } from '../../features/dashboard/pages/dashboard-page';
import { FORGOT_PASSWORD_PAGE_ROUTES } from '../../features/dashboard/pages/forgot-password-page';
import { RESET_PASSWORD_PAGE_ROUTES } from '../../features/dashboard/pages/reset-password-page';
import { EXPORT_ROUTES } from '../../features/export/export.routes';
import { EXPORT_PAGE_ROUTES } from '../../features/export/pages/export-page';
import { ABOUT_PAGE_ROUTES } from '../../features/info/pages/about-page';
import { HELP_PAGE_ROUTES } from '../../features/info/pages/help-page';
import { PRIVACY_PAGE_ROUTES } from '../../features/info/pages/privacy-page';
import { TERMS_ACCEPTANCE_PAGE_ROUTES } from '../../features/info/pages/terms-acceptance-page';
import { TERMS_PAGE_ROUTES } from '../../features/info/pages/terms-page';
import { DOWNLOAD_ROUTES } from '../../features/download/download.routes';
import { LANDING_ROUTES } from '../../features/landing/landing.routes';
import { SUPPORT_FEEDBACK_PAGE_ROUTES } from '../../features/support/pages/support-feedback-page';
import { authGuard, termsAcceptanceGuard } from '../guards';
import { PROFILE_ROUTES } from '../../features/profile/profile.routes';
import { PROFILE_PAGE_ROUTES } from '../../features/profile/pages/profile-page';
import {
  APP_ROUTE_COMMANDS,
  APP_ROUTE_SEGMENTS,
  APP_ROUTE_TITLES,
  APP_ROUTE_URLS,
} from './app-routes.config';

describe('app-routes.config', () => {
  // Cenário: Consistência entre catálogo global de rotas, rotas raiz e sub-rotas aninhadas em checklist.
  // Objetivo: Garantir que cada página possua seu arquivo de rotas próprio composto nas features e com exportação sob `/checklist/export`.
  it('should align global route segments, URLs, navigation commands, and nested checklist/export routes', () => {
    expect(APP_ROUTE_URLS.landing).toBe('/');
    expect(APP_ROUTE_URLS.dashboard).toBe('/explore');
    expect(APP_ROUTE_URLS.signin).toBe('/signin');
    expect(APP_ROUTE_URLS.signUp).toBe('/sign_up');
    expect(APP_ROUTE_URLS.checklist).toBe('/checklist');
    expect(APP_ROUTE_URLS.checklistFill).toBe('/checklist/fill');
    expect(APP_ROUTE_URLS.checklistExport).toBe('/checklist/export');
    expect(APP_ROUTE_URLS.export).toBe('/checklist/export');

    expect(APP_ROUTE_COMMANDS.landing).toEqual(['/']);
    expect(APP_ROUTE_COMMANDS.dashboard).toEqual(['/explore']);
    expect(APP_ROUTE_COMMANDS.signin).toEqual(['/signin']);
    expect(APP_ROUTE_COMMANDS.signUp).toEqual(['/sign_up']);
    expect(APP_ROUTE_COMMANDS.checklist).toEqual(['/checklist']);
    expect(APP_ROUTE_COMMANDS.checklistFill).toEqual(['/checklist', 'fill']);
    expect(APP_ROUTE_COMMANDS.checklistExport).toEqual(['/checklist', 'export']);
    expect(APP_ROUTE_COMMANDS.export).toEqual(['/checklist', 'export']);

    expect(routes.map((route) => route.path)).toEqual([
      '',
      APP_ROUTE_SEGMENTS.dashboard,
      'dashboard',
      APP_ROUTE_SEGMENTS.signin,
      APP_ROUTE_SEGMENTS.signUp,
      APP_ROUTE_SEGMENTS.authForgotPassword,
      APP_ROUTE_SEGMENTS.authResetPassword,
      APP_ROUTE_SEGMENTS.authActivate,
      APP_ROUTE_SEGMENTS.checklist,
      APP_ROUTE_SEGMENTS.profile,
      APP_ROUTE_SEGMENTS.download,
      APP_ROUTE_SEGMENTS.about,
      APP_ROUTE_SEGMENTS.help,
      APP_ROUTE_SEGMENTS.glossary,
      'glossario',
      'glosario',
      APP_ROUTE_SEGMENTS.contact,
      'contato',
      APP_ROUTE_SEGMENTS.supportFeedback,
      APP_ROUTE_SEGMENTS.privacy,
      'privacidade',
      APP_ROUTE_SEGMENTS.termsAccept,
      APP_ROUTE_SEGMENTS.terms,
      'termos',
      APP_ROUTE_SEGMENTS.forbidden,
      APP_ROUTE_SEGMENTS.error,
      APP_ROUTE_SEGMENTS.notFound,
      '**',
    ]);
    expect(typeof routes[0]?.loadChildren).toBe('function');
    expect(routes[0]?.pathMatch).toBe('full');
    expect(routes.find((route) => route.path === '**')?.redirectTo).toBeUndefined();
    expect(LANDING_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.landing);

    expect(APP_ROUTE_URLS.profile).toBe('/profile');
    expect(APP_ROUTE_COMMANDS.profile).toEqual(['/profile']);
    expect(PROFILE_ROUTES).toEqual([...PROFILE_PAGE_ROUTES]);
    expect(PROFILE_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.profile);
    expect(PROFILE_PAGE_ROUTES[0]?.canActivate).toEqual([authGuard, termsAcceptanceGuard]);

    expect(APP_ROUTE_URLS.download).toBe('/download');
    expect(APP_ROUTE_URLS.about).toBe('/about');
    expect(APP_ROUTE_URLS.help).toBe('/help');
    expect(APP_ROUTE_URLS.supportFeedback).toBe('/support/feedback');
    expect(APP_ROUTE_URLS.privacy).toBe('/privacy');
    expect(APP_ROUTE_URLS.terms).toBe('/terms');
    expect(APP_ROUTE_URLS.termsAccept).toBe('/terms/accept');
    expect(APP_ROUTE_COMMANDS.download).toEqual(['/download']);
    expect(APP_ROUTE_COMMANDS.about).toEqual(['/about']);
    expect(APP_ROUTE_COMMANDS.help).toEqual(['/help']);
    expect(APP_ROUTE_COMMANDS.supportFeedback).toEqual(['/support/feedback']);
    expect(APP_ROUTE_COMMANDS.privacy).toEqual(['/privacy']);
    expect(APP_ROUTE_COMMANDS.terms).toEqual(['/terms']);
    expect(APP_ROUTE_COMMANDS.termsAccept).toEqual(['/terms/accept']);
    expect(DOWNLOAD_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.download);
    expect(ABOUT_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.about);
    expect(HELP_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.help);
    expect(SUPPORT_FEEDBACK_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.supportFeedback);
    expect(PRIVACY_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.privacy);
    expect(TERMS_ACCEPTANCE_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.termsAccept);
    expect(TERMS_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.terms);

    expect(APP_ROUTE_URLS.authForgotPassword).toBe('/auth/forgot-password');
    expect(APP_ROUTE_URLS.authResetPassword).toBe('/auth/reset-password');
    expect(APP_ROUTE_URLS.authActivate).toBe('/auth/activate');
    expect(APP_ROUTE_COMMANDS.authForgotPassword).toEqual(['/auth/forgot-password']);
    expect(APP_ROUTE_COMMANDS.authResetPassword).toEqual(['/auth/reset-password']);
    expect(APP_ROUTE_COMMANDS.authActivate).toEqual(['/auth/activate']);
    expect(FORGOT_PASSWORD_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.authForgotPassword);
    expect(RESET_PASSWORD_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.authResetPassword);
    expect(ACTIVATE_ACCOUNT_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.authActivate);

    expect(DASHBOARD_ROUTES).toEqual([...DASHBOARD_PAGE_ROUTES]);
    expect(DASHBOARD_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.dashboard);

    expect(CHECKLIST_ROUTES.slice(0, 2)).toEqual([
      ...CHECKLIST_START_PAGE_ROUTES,
      ...CHECKLIST_PAGE_ROUTES,
    ]);
    expect(CHECKLIST_ROUTES[0]?.path).toBe(APP_ROUTE_SEGMENTS.checklistStart);
    expect(CHECKLIST_ROUTES[1]?.path).toBe(APP_ROUTE_SEGMENTS.checklistFill);
    expect(CHECKLIST_ROUTES[1]?.canActivate).toEqual([termsAcceptanceGuard, checklistFillGuard]);
    expect(CHECKLIST_ROUTES[2]?.path).toBe(APP_ROUTE_SEGMENTS.checklistExport);
    expect(typeof CHECKLIST_ROUTES[2]?.loadChildren).toBe('function');

    expect(EXPORT_ROUTES).toEqual([...EXPORT_PAGE_ROUTES]);
    expect(EXPORT_PAGE_ROUTES[0]?.title).toBe(APP_ROUTE_TITLES.export);
  });

  // Cenário: novas rotas de status (403 e erro grave) e título da rota curinga 404.
  // Objetivo: manter segmento, URL, comando e título alinhados, sem registrar ainda as rotas em app.routes.
  it('should expose forbidden and error status routes with titles and a not-found title', () => {
    expect(APP_ROUTE_SEGMENTS.forbidden).toBe('forbidden');
    expect(APP_ROUTE_SEGMENTS.error).toBe('error');
    expect(APP_ROUTE_URLS.forbidden).toBe('/forbidden');
    expect(APP_ROUTE_URLS.error).toBe('/error');
    expect(APP_ROUTE_COMMANDS.forbidden).toEqual(['/forbidden']);
    expect(APP_ROUTE_COMMANDS.error).toEqual(['/error']);
    expect(APP_ROUTE_TITLES.forbidden).toBe('Acesso negado — Kink Consent Manager');
    expect(APP_ROUTE_TITLES.error).toBe('Algo deu errado — Kink Consent Manager');
    expect(APP_ROUTE_TITLES.notFound).toBe('Página não encontrada — Kink Consent Manager');
  });

  // Cenário: endereço fixo da página 404 para testes.
  // Objetivo: /not-found tem segmento, URL e comando próprios, além da rota curinga.
  it('should expose a fixed not-found route for tests', () => {
    // Assert
    expect(APP_ROUTE_SEGMENTS.notFound).toBe('not-found');
    expect(APP_ROUTE_URLS.notFound).toBe('/not-found');
    expect(APP_ROUTE_COMMANDS.notFound).toEqual(['/not-found']);
  });
});
