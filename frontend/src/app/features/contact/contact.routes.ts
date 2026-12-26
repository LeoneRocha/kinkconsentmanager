import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../core/routes';
import { indexableRouteData } from '../../core/seo/seo-routes.config';
import { contactUnsavedGuard } from './guards/contact-unsaved.guard';
import { ContactPageComponent } from './pages/contact-page';

export const CONTACT_ROUTES: Routes = [
  {
    path: '',
    component: ContactPageComponent,
    title: APP_ROUTE_TITLES.contact,
    data: indexableRouteData('/contact'),
    canDeactivate: [contactUnsavedGuard],
  },
];
