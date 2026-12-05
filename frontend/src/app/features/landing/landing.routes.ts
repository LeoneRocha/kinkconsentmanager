import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../core/routes';
import { LandingPageComponent } from './pages/landing-page/landing-page.component';

export const LANDING_ROUTES: Routes = [
  {
    path: '',
    component: LandingPageComponent,
    title: APP_ROUTE_TITLES.landing,
  },
];
