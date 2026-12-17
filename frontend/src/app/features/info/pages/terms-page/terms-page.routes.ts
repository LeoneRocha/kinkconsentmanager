import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { TermsPageComponent } from './terms-page.component';
import { indexableRouteData } from '../../../../core/seo/seo-routes.config';

export const TERMS_PAGE_ROUTES: Routes = [
  {
    path: '',
    component: TermsPageComponent,
    title: APP_ROUTE_TITLES.terms,
    data: indexableRouteData('/terms'),
  },
];
