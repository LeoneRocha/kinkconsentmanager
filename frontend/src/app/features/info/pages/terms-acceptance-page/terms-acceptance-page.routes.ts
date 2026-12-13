import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { TermsAcceptancePageComponent } from './terms-acceptance-page.component';

export const TERMS_ACCEPTANCE_PAGE_ROUTES: Routes = [
  {
    path: '',
    component: TermsAcceptancePageComponent,
    title: APP_ROUTE_TITLES.termsAccept,
  },
];
