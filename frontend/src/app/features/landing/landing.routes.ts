import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../core/routes';
import { LandingPageComponent } from './pages/landing-page/landing-page.component';
import { indexableRouteData } from '../../core/seo/seo-routes.config';

export const LANDING_ROUTES: Routes = [
  {
    path: '',
    component: LandingPageComponent,
    title: APP_ROUTE_TITLES.landing,
    data: indexableRouteData('/'),
  },
];
