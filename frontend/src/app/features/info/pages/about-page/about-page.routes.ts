import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { AboutPageComponent } from './about-page.component';

export const ABOUT_PAGE_ROUTES: Routes = [
  {
    path: '',
    component: AboutPageComponent,
    title: APP_ROUTE_TITLES.about,
  },
];
