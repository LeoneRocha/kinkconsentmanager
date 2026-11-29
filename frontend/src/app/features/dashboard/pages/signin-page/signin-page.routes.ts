import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { SigninPageComponent } from './signin-page.component';

export const SIGNIN_PAGE_ROUTES: Routes = [
  {
    path: '',
    title: APP_ROUTE_TITLES.signin,
    component: SigninPageComponent,
  },
];
