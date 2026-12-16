import { InjectionToken } from '@angular/core';
import { ExternalAuthUxMode, ExternalIdentityProvider, ExternalSignInMode } from '../models';

/** Opções de renderização do botão oficial do provedor. */
export interface ExternalButtonOptions {
  readonly mode: ExternalSignInMode;
  /** Cultura ativa da UI (`pt-BR`, `en-US`, `es-ES`). */
  readonly locale: string;
  /** Largura do botão em pixels (o provedor pode limitar o intervalo aceito). */
  readonly width?: number;
  /** Tema visual ativo da UI para harmonizar o botão do provedor. */
  readonly theme?: 'light' | 'dark';
  /** Modo de janela de autenticação externa ('redirect' ou 'popup'; padrão do client quando omitido: 'popup'). */
  readonly uxMode?: ExternalAuthUxMode;
  /** Sinal opcional de cancelamento para abortar renderizações assíncronas após destruição. */
  readonly signal?: AbortSignal;
  /** Chamado quando o provedor falha de forma inesperada após o clique (não é chamado em cancelamento do usuário). */
  readonly onError?: (error: unknown) => void;
}

/**
 * Strategy por provedor de identidade externa. Páginas e painéis conhecem apenas esta abstração;
 * detalhes do SDK do provedor (ex.: Google Identity Services) ficam na implementação.
 */
export interface ExternalIdentityClient {
  readonly provider: ExternalIdentityProvider;

  /** Provedor configurado (ex.: Client ID presente) e utilizável neste ambiente. */
  isEnabled(): boolean;

  /**
   * Renderiza o botão oficial do provedor em `host` e entrega o `id_token` emitido ao callback.
   * O token deve ser repassado imediatamente ao backend e nunca persistido.
   */
  renderButton(
    host: HTMLElement,
    options: ExternalButtonOptions,
    onIdToken: (idToken: string) => void,
  ): Promise<void>;

  /**
   * Indica se o provedor consegue emitir um `id_token` NOVO neste ambiente (vínculo e reautenticação).
   * Quando omitido, assume-se que sim (ex.: Google). Microsoft depende do MSAL habilitado.
   */
  supportsFreshToken?(): boolean;

  /** Cancela prompts pendentes do provedor. */
  dispose(): void;
}

/** Token multi com as implementações registradas via `provideExternalIdentity(...)`. */
export const EXTERNAL_IDENTITY_CLIENTS = new InjectionToken<readonly ExternalIdentityClient[]>(
  'EXTERNAL_IDENTITY_CLIENTS',
);
