import { Routes } from '@angular/router';
import { termsAcceptanceGuard } from '../../../../core/guards';
import { APP_ROUTE_SEGMENTS, APP_ROUTE_TITLES } from '../../../../core/routes';
import { ChecklistStartPageComponent } from './checklist-start-page.component';
import { indexableRouteData } from '../../../../core/seo/seo-routes.config';

export const CHECKLIST_START_PAGE_ROUTES: Routes = [
  {
    path: APP_ROUTE_SEGMENTS.checklistStart,
    canActivate: [termsAcceptanceGuard],
    title: APP_ROUTE_TITLES.checklistStart,
    data: indexableRouteData('/checklist'),
    component: ChecklistStartPageComponent,
  },
];
