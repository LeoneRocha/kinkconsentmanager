import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../core/routes';
import { DownloadPageComponent } from './pages/download-page/download-page.component';

export const DOWNLOAD_ROUTES: Routes = [
  {
    path: '',
    component: DownloadPageComponent,
    title: APP_ROUTE_TITLES.download,
  },
];
