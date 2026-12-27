import { Routes } from '@angular/router';
import { APP_ROUTE_SEGMENTS, APP_ROUTE_TITLES } from './core/routes';
import { NOINDEX_ROUTE_DATA } from './core/seo/seo-routes.config';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadChildren: () => import('./features/landing/landing.routes').then((m) => m.LANDING_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.dashboard,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
  },
  {
    path: 'dashboard',
    redirectTo: APP_ROUTE_SEGMENTS.dashboard,
    pathMatch: 'full',
  },
  {
    path: APP_ROUTE_SEGMENTS.signin,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/dashboard/pages/signin-page').then((m) => m.SIGNIN_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.signUp,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/dashboard/pages/sign-up-page').then((m) => m.SIGN_UP_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.authForgotPassword,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/dashboard/pages/forgot-password-page').then(
        (m) => m.FORGOT_PASSWORD_PAGE_ROUTES,
      ),
  },
  {
    path: APP_ROUTE_SEGMENTS.authResetPassword,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/dashboard/pages/reset-password-page').then(
        (m) => m.RESET_PASSWORD_PAGE_ROUTES,
      ),
  },
  {
    path: APP_ROUTE_SEGMENTS.authActivate,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/dashboard/pages/activate-account-page').then(
        (m) => m.ACTIVATE_ACCOUNT_PAGE_ROUTES,
      ),
  },
  {
    path: APP_ROUTE_SEGMENTS.checklist,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/checklist/checklist.routes').then((m) => m.CHECKLIST_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.profile,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () => import('./features/profile/profile.routes').then((m) => m.PROFILE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.download,
    loadChildren: () =>
      import('./features/download/download.routes').then((m) => m.DOWNLOAD_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.about,
    loadChildren: () => import('./features/info/pages/about-page').then((m) => m.ABOUT_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.help,
    loadChildren: () => import('./features/info/pages/help-page').then((m) => m.HELP_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.glossary,
    loadChildren: () =>
      import('./features/glossary/glossary.routes').then((m) => m.GLOSSARY_ROUTES),
  },
  {
    path: 'glossario',
    redirectTo: APP_ROUTE_SEGMENTS.glossary,
    pathMatch: 'full',
  },
  {
    path: 'glosario',
    redirectTo: APP_ROUTE_SEGMENTS.glossary,
    pathMatch: 'full',
  },
  {
    path: APP_ROUTE_SEGMENTS.contact,
    loadChildren: () => import('./features/contact/contact.routes').then((m) => m.CONTACT_ROUTES),
  },
  {
    path: 'contato',
    loadChildren: () => import('./features/contact/contact.routes').then((m) => m.CONTACT_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.supportFeedback,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/support/pages/support-feedback-page').then(
        (m) => m.SUPPORT_FEEDBACK_PAGE_ROUTES,
      ),
  },
  {
    path: APP_ROUTE_SEGMENTS.privacy,
    loadChildren: () =>
      import('./features/info/pages/privacy-page').then((m) => m.PRIVACY_PAGE_ROUTES),
  },
  {
    path: 'privacidade',
    loadChildren: () =>
      import('./features/info/pages/privacy-page').then((m) => m.PRIVACY_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.termsAccept,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/info/pages/terms-acceptance-page').then(
        (m) => m.TERMS_ACCEPTANCE_PAGE_ROUTES,
      ),
  },
  {
    path: APP_ROUTE_SEGMENTS.terms,
    loadChildren: () => import('./features/info/pages/terms-page').then((m) => m.TERMS_PAGE_ROUTES),
  },
  {
    path: 'termos',
    loadChildren: () => import('./features/info/pages/terms-page').then((m) => m.TERMS_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.forbidden,
    title: APP_ROUTE_TITLES.forbidden,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/status/pages/forbidden-page').then((m) => m.FORBIDDEN_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.error,
    title: APP_ROUTE_TITLES.error,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/status/pages/fatal-error-page').then((m) => m.FATAL_ERROR_PAGE_ROUTES),
  },
  {
    // Endereço fixo da 404 para testes e links; a rota curinga abaixo cobre qualquer endereço inexistente.
    path: APP_ROUTE_SEGMENTS.notFound,
    title: APP_ROUTE_TITLES.notFound,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/status/pages/not-found-page').then((m) => m.NOT_FOUND_PAGE_ROUTES),
  },
  {
    path: '**',
    title: APP_ROUTE_TITLES.notFound,
    data: NOINDEX_ROUTE_DATA,
    loadChildren: () =>
      import('./features/status/pages/not-found-page').then((m) => m.NOT_FOUND_PAGE_ROUTES),
  },
];
