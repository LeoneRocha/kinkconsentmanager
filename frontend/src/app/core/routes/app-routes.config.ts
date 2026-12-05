/**
 * Registro central de rotas globais da aplicação (segmentos, URLs, comandos de navegação e títulos).
 * Mantido livre de imports de componentes para preservar 100% do lazy loading dos módulos.
 */
export const APP_ROUTE_SEGMENTS = {
  landing: '',
  dashboard: 'dashboard',
  signin: 'signin',
  signUp: 'sign_up',
  authForgotPassword: 'auth/forgot-password',
  authResetPassword: 'auth/reset-password',
  authActivate: 'auth/activate',
  checklist: 'checklist',
  checklistStart: '',
  checklistFill: 'fill',
  checklistExport: 'export',
  checklistShared: 'shared',
  export: 'export',
  download: 'download',
  about: 'about',
  help: 'help',
  privacy: 'privacy',
  terms: 'terms',
} as const;

export const APP_ROUTE_URLS = {
  landing: '/',
  dashboard: `/${APP_ROUTE_SEGMENTS.dashboard}`,
  signin: `/${APP_ROUTE_SEGMENTS.signin}`,
  signUp: `/${APP_ROUTE_SEGMENTS.signUp}`,
  authForgotPassword: `/${APP_ROUTE_SEGMENTS.authForgotPassword}`,
  authResetPassword: `/${APP_ROUTE_SEGMENTS.authResetPassword}`,
  authActivate: `/${APP_ROUTE_SEGMENTS.authActivate}`,
  checklist: `/${APP_ROUTE_SEGMENTS.checklist}`,
  checklistFill: `/${APP_ROUTE_SEGMENTS.checklist}/${APP_ROUTE_SEGMENTS.checklistFill}`,
  checklistExport: `/${APP_ROUTE_SEGMENTS.checklist}/${APP_ROUTE_SEGMENTS.checklistExport}`,
  checklistShared: `/${APP_ROUTE_SEGMENTS.checklist}/${APP_ROUTE_SEGMENTS.checklistShared}`,
  export: `/${APP_ROUTE_SEGMENTS.checklist}/${APP_ROUTE_SEGMENTS.checklistExport}`,
  download: `/${APP_ROUTE_SEGMENTS.download}`,
  about: `/${APP_ROUTE_SEGMENTS.about}`,
  help: `/${APP_ROUTE_SEGMENTS.help}`,
  privacy: `/${APP_ROUTE_SEGMENTS.privacy}`,
  terms: `/${APP_ROUTE_SEGMENTS.terms}`,
} as const;

export const APP_ROUTE_COMMANDS = {
  landing: [APP_ROUTE_URLS.landing] as readonly string[],
  dashboard: [APP_ROUTE_URLS.dashboard] as readonly string[],
  signin: [APP_ROUTE_URLS.signin] as readonly string[],
  signUp: [APP_ROUTE_URLS.signUp] as readonly string[],
  authForgotPassword: [APP_ROUTE_URLS.authForgotPassword] as readonly string[],
  authResetPassword: [APP_ROUTE_URLS.authResetPassword] as readonly string[],
  authActivate: [APP_ROUTE_URLS.authActivate] as readonly string[],
  checklist: [APP_ROUTE_URLS.checklist] as readonly string[],
  checklistFill: [APP_ROUTE_URLS.checklist, APP_ROUTE_SEGMENTS.checklistFill] as readonly string[],
  checklistExport: [
    APP_ROUTE_URLS.checklist,
    APP_ROUTE_SEGMENTS.checklistExport,
  ] as readonly string[],
  checklistShared: [
    APP_ROUTE_URLS.checklist,
    APP_ROUTE_SEGMENTS.checklistShared,
  ] as readonly string[],
  export: [APP_ROUTE_URLS.checklist, APP_ROUTE_SEGMENTS.checklistExport] as readonly string[],
  download: [APP_ROUTE_URLS.download] as readonly string[],
  about: [APP_ROUTE_URLS.about] as readonly string[],
  help: [APP_ROUTE_URLS.help] as readonly string[],
  privacy: [APP_ROUTE_URLS.privacy] as readonly string[],
  terms: [APP_ROUTE_URLS.terms] as readonly string[],
} as const;

export const APP_ROUTE_TITLES = {
  landing: 'Kink Consent Manager — Apresentação',
  dashboard: 'Kink Consent Manager — Painel Inicial',
  signin: 'Entrar — Kink Consent Manager',
  signUp: 'Criar conta — Kink Consent Manager',
  authForgotPassword: 'Recuperar senha — Kink Consent Manager',
  authResetPassword: 'Redefinir senha — Kink Consent Manager',
  authActivate: 'Ativar conta — Kink Consent Manager',
  checklistStart: 'Kink Consent Manager — Escolher Modo do Checklist',
  checklistFill: 'Kink Consent Manager — Preenchimento do Checklist',
  export: 'Exportar Checklist — Kink Consent Manager',
  checklistShared: 'Checklist Compartilhado — Kink Consent Manager',
  download: 'Download — Kink Consent Manager',
  about: 'Sobre nós — Kink Consent Manager',
  help: 'Ajuda — Kink Consent Manager',
  privacy: 'Política de Privacidade — Kink Consent Manager',
  terms: 'Termos de Uso — Kink Consent Manager',
} as const;
