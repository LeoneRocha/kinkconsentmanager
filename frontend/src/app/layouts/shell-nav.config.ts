import { APP_ROUTE_COMMANDS } from '../core/routes';

/**
 * Visibility of a shell nav/CTA item relative to auth state.
 * Extend with more flags later without changing renderers.
 */
export type ShellNavAuthVisibility = 'always' | 'guest' | 'authenticated';

export type ShellNavItemKind = 'link' | 'cta-primary' | 'cta-secondary';

/**
 * Declarative nav entry — add routes here to extend header without template churn.
 */
export interface ShellNavItem {
  readonly id: string;
  readonly labelKey: string;
  readonly route: readonly string[];
  readonly badgeKey?: string;
  readonly authVisibility?: ShellNavAuthVisibility;
  readonly kind?: ShellNavItemKind;
  readonly testId?: string;
}

/** Primary center links (desktop + mobile drawer). */
export const SHELL_PRIMARY_NAV: readonly ShellNavItem[] = [
  {
    id: 'home',
    labelKey: 'navHome',
    route: APP_ROUTE_COMMANDS.landing,
    testId: 'header-nav-home',
  },
  {
    id: 'dashboard',
    labelKey: 'navPanel',
    route: APP_ROUTE_COMMANDS.dashboard,
    testId: 'header-nav-dashboard',
  },
  {
    id: 'glossary',
    labelKey: 'navGlossary',
    route: APP_ROUTE_COMMANDS.glossary,
    testId: 'header-nav-glossary',
  },
  {
    id: 'checklist',
    labelKey: 'navChecklist',
    route: APP_ROUTE_COMMANDS.checklist,
    testId: 'header-nav-checklist',
  },
  {
    id: 'download',
    labelKey: 'navDownload',
    route: APP_ROUTE_COMMANDS.download,
    testId: 'header-nav-download',
  },
  {
    id: 'help',
    labelKey: 'navHelp',
    route: APP_ROUTE_COMMANDS.help,
    testId: 'header-nav-help',
  },
];

/**
 * Auth CTA único para visitantes: Entrar (login; cadastro fica no fluxo da tela de login).
 * Menu autenticado cobre a sessão logada.
 */
export const SHELL_HEADER_CTAS: readonly ShellNavItem[] = [
  {
    id: 'signin',
    labelKey: 'navSignIn',
    route: APP_ROUTE_COMMANDS.signin,
    authVisibility: 'guest',
    kind: 'cta-secondary',
    testId: 'header-nav-signin',
  },
];

export function isShellNavVisible(item: ShellNavItem, isAuthenticated: boolean): boolean {
  const visibility = item.authVisibility ?? 'always';
  if (visibility === 'guest') {
    return !isAuthenticated;
  }
  if (visibility === 'authenticated') {
    return isAuthenticated;
  }
  return true;
}
