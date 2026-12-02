import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { ResetPasswordPageComponent } from './reset-password-page.component';

export const RESET_PASSWORD_PAGE_ROUTES: Routes = [
  {
    path: '',
    title: APP_ROUTE_TITLES.authResetPassword,
    component: ResetPasswordPageComponent,
  },
];
