import { Routes } from '@angular/router';
import { APP_ROUTE_SEGMENTS } from './core/routes';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadChildren: () => import('./features/landing/landing.routes').then((m) => m.LANDING_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.dashboard,
    loadChildren: () =>
      import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.signin,
    loadChildren: () =>
      import('./features/dashboard/pages/signin-page').then((m) => m.SIGNIN_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.signUp,
    loadChildren: () =>
      import('./features/dashboard/pages/sign-up-page').then((m) => m.SIGN_UP_PAGE_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.authForgotPassword,
    loadChildren: () =>
      import('./features/dashboard/pages/forgot-password-page').then(
        (m) => m.FORGOT_PASSWORD_PAGE_ROUTES,
      ),
  },
  {
    path: APP_ROUTE_SEGMENTS.authResetPassword,
    loadChildren: () =>
      import('./features/dashboard/pages/reset-password-page').then(
        (m) => m.RESET_PASSWORD_PAGE_ROUTES,
      ),
  },
  {
    path: APP_ROUTE_SEGMENTS.authActivate,
    loadChildren: () =>
      import('./features/dashboard/pages/activate-account-page').then(
        (m) => m.ACTIVATE_ACCOUNT_PAGE_ROUTES,
      ),
  },
  {
    path: APP_ROUTE_SEGMENTS.checklist,
    loadChildren: () =>
      import('./features/checklist/checklist.routes').then((m) => m.CHECKLIST_ROUTES),
  },
  {
    path: APP_ROUTE_SEGMENTS.profile,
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
    path: APP_ROUTE_SEGMENTS.supportFeedback,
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
    path: '**',
    redirectTo: '',
  },
];
