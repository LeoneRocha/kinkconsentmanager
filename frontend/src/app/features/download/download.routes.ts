import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../core/routes';
import { DownloadPageComponent } from './pages/download-page/download-page.component';
import { indexableRouteData } from '../../core/seo/seo-routes.config';

export const DOWNLOAD_ROUTES: Routes = [
  {
    path: '',
    component: DownloadPageComponent,
    title: APP_ROUTE_TITLES.download,
    data: indexableRouteData('/download'),
  },
];
