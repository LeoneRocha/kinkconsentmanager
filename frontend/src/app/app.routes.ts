import { Routes } from '@angular/router';
import { APP_ROUTE_SEGMENTS } from './core/routes';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: APP_ROUTE_SEGMENTS.dashboard,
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
    path: APP_ROUTE_SEGMENTS.checklist,
    loadChildren: () =>
      import('./features/checklist/checklist.routes').then((m) => m.CHECKLIST_ROUTES),
  },
  {
    path: '**',
    redirectTo: APP_ROUTE_SEGMENTS.dashboard,
  },
];
