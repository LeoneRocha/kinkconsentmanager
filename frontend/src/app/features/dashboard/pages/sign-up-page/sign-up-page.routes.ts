import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { SignUpPageComponent } from './sign-up-page.component';

export const SIGN_UP_PAGE_ROUTES: Routes = [
  {
    path: '',
    title: APP_ROUTE_TITLES.signUp,
    component: SignUpPageComponent,
  },
];
