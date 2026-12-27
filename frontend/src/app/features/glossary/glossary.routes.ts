import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../core/routes';
import { indexableRouteData } from '../../core/seo/seo-routes.config';
import { GlossaryPageComponent } from './pages/glossary-page';

export const GLOSSARY_ROUTES: Routes = [
  {
    path: '',
    component: GlossaryPageComponent,
    title: APP_ROUTE_TITLES.glossary,
    data: indexableRouteData('/glossary'),
  },
];
