import { Routes } from '@angular/router';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import { SupportFeedbackPageComponent } from './support-feedback-page.component';

export const SUPPORT_FEEDBACK_PAGE_ROUTES: Routes = [
  {
    path: '',
    component: SupportFeedbackPageComponent,
    title: APP_ROUTE_TITLES.supportFeedback,
  },
];
