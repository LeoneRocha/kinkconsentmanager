import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { ActivateAccountPageComponent } from './activate-account-page.component';

export const ACTIVATE_ACCOUNT_PAGE_ROUTES: Routes = [
  {
    path: '',
    title: APP_ROUTE_TITLES.authActivate,
    component: ActivateAccountPageComponent,
  },
];
