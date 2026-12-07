/** Espelha o enum `ExternalIdentityProvider` do backend (serializado como string). */
export type ExternalIdentityProvider = 'Google' | 'Microsoft' | 'Apple';

/** Segmento de rota da API (`/auth/external/{provider}`, `/account/external-logins/{provider}`). */
export const EXTERNAL_PROVIDER_ROUTE: Readonly<Record<ExternalIdentityProvider, string>> = {
  Google: 'google',
  Microsoft: 'microsoft',
  Apple: 'apple',
};

/** Chave i18n `ui` (`pages/auth`) com o nome de exibição de cada provedor. */
export const EXTERNAL_PROVIDER_NAME_KEY: Readonly<Record<ExternalIdentityProvider, string>> = {
  Google: 'authProviderNameGoogle',
  Microsoft: 'authProviderNameMicrosoft',
  Apple: 'authProviderNameApple',
};

/** Contexto de uso do botão de provedor (ajusta o texto oficial exibido pelo provedor). */
export type ExternalSignInMode = 'signin' | 'signup' | 'link' | 'reauth';

/** Modo de exibição da janela de autenticação externa ('redirect' = mesma aba; 'popup' = janela separada). */
export type ExternalAuthUxMode = 'redirect' | 'popup';
