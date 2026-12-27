import { environment } from '../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../core/routes';
import { isShellNavVisible, ShellNavAuthVisibility, ShellNavItem } from './shell-nav.config';

/**
 * Footer column definition — append columns/links here for maintenance.
 */
export interface ShellFooterColumn {
  readonly id: string;
  readonly titleKey: string;
  readonly links: readonly ShellNavItem[];
}

export const SHELL_FOOTER_COLUMNS: readonly ShellFooterColumn[] = [
  {
    id: 'product',
    titleKey: 'footerColProduct',
    links: [
      {
        id: 'dashboard',
        labelKey: 'navPanel',
        route: APP_ROUTE_COMMANDS.dashboard,
        testId: 'footer-nav-dashboard',
      },
      {
        id: 'glossary',
        labelKey: 'footerGlossaryLink',
        route: APP_ROUTE_COMMANDS.glossary,
        testId: 'footer-glossary-link',
      },
      {
        id: 'checklist',
        labelKey: 'navChecklist',
        route: APP_ROUTE_COMMANDS.checklist,
        testId: 'footer-nav-checklist',
      },
      {
        id: 'download',
        labelKey: 'navDownload',
        route: APP_ROUTE_COMMANDS.download,
        testId: 'footer-nav-download',
      },
    ],
  },
  {
    id: 'account',
    titleKey: 'footerColAccount',
    links: [
      {
        id: 'signin',
        labelKey: 'navSignIn',
        route: APP_ROUTE_COMMANDS.signin,
        authVisibility: 'guest' satisfies ShellNavAuthVisibility,
        testId: 'footer-nav-signin',
      },
      {
        id: 'signup',
        labelKey: 'navSignUp',
        route: APP_ROUTE_COMMANDS.signUp,
        authVisibility: 'guest' satisfies ShellNavAuthVisibility,
        testId: 'footer-nav-signup',
      },
    ],
  },
  {
    id: 'support',
    titleKey: 'footerColSupport',
    links: [
      {
        id: 'about',
        labelKey: 'footerAboutLink',
        route: APP_ROUTE_COMMANDS.about,
        testId: 'footer-about-link',
      },
      {
        id: 'help',
        labelKey: 'footerHelpLink',
        route: APP_ROUTE_COMMANDS.help,
        testId: 'footer-help-link',
      },
      {
        id: 'contact',
        labelKey: 'footerContactLink',
        route: APP_ROUTE_COMMANDS.contact,
        testId: 'footer-contact-link',
      },
      {
        id: 'feedback',
        labelKey: 'footerFeedbackLink',
        route: APP_ROUTE_COMMANDS.supportFeedback,
        testId: 'footer-feedback-link',
      },
    ],
  },
  {
    id: 'legal',
    titleKey: 'footerColLegal',
    links: [
      {
        id: 'privacy',
        labelKey: 'footerPrivacyLink',
        route: APP_ROUTE_COMMANDS.privacy,
        testId: 'footer-privacy-link',
      },
      {
        id: 'terms',
        labelKey: 'footerTermsLink',
        route: APP_ROUTE_COMMANDS.terms,
        testId: 'footer-terms-link',
      },
    ],
  },
];

/** Visibilidade de link do footer (auth + feature flags). */
export function isShellFooterLinkVisible(item: ShellNavItem, isAuthenticated: boolean): boolean {
  if (item.id === 'feedback' && environment.supportFeedback.enabled !== true) {
    return false;
  }
  return isShellNavVisible(item, isAuthenticated);
}
