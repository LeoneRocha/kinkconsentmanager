import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { HelpPageComponent } from './help-page.component';

export const HELP_PAGE_ROUTES: Routes = [
  {
    path: '',
    component: HelpPageComponent,
    title: APP_ROUTE_TITLES.help,
  },
];
