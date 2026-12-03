import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { PrivacyPageComponent } from './privacy-page.component';

export const PRIVACY_PAGE_ROUTES: Routes = [
  {
    path: '',
    component: PrivacyPageComponent,
    title: APP_ROUTE_TITLES.privacy,
  },
];
