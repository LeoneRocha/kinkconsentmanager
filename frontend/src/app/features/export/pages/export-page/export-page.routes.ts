import { Routes } from '@angular/router';
import { termsAcceptanceGuard } from '../../../../core/guards';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { ExportPageComponent } from './export-page.component';

export const EXPORT_PAGE_ROUTES: Routes = [
  {
    path: '',
    canActivate: [termsAcceptanceGuard],
    title: APP_ROUTE_TITLES.export,
    component: ExportPageComponent,
  },
];
