import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { ForgotPasswordPageComponent } from './forgot-password-page.component';

export const FORGOT_PASSWORD_PAGE_ROUTES: Routes = [
  {
    path: '',
    title: APP_ROUTE_TITLES.authForgotPassword,
    component: ForgotPasswordPageComponent,
  },
];
