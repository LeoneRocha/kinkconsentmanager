import { Routes } from '@angular/router';
import { authGuard, termsAcceptanceGuard } from '../../../../core/guards';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { ProfilePageComponent } from './profile-page.component';

export const PROFILE_PAGE_ROUTES: Routes = [
  {
    path: '',
    component: ProfilePageComponent,
    canActivate: [authGuard, termsAcceptanceGuard],
    title: APP_ROUTE_TITLES.profile,
  },
];
