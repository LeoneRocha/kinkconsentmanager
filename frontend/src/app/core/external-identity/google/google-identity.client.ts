import { DOCUMENT } from '@angular/common';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { ExternalSignInMode } from '../../models';
import { API_BASE_URL } from '../../services/base-data.service';
import { ExternalButtonOptions, ExternalIdentityClient } from '../external-identity-client';
import { GoogleIdentityScriptLoader } from './google-identity-script-loader.service';
import {
  GoogleButtonConfiguration,
  GoogleIdConfiguration,
  WindowWithGoogleIdentity,
} from './google-identity.types';

/** Flag explícita para habilitar/desabilitar o botão e o fluxo do Google na UI. */
export const GOOGLE_IDENTITY_ENABLED = new InjectionToken<boolean>('GOOGLE_IDENTITY_ENABLED', {
  providedIn: 'root',
  factory: () => environment.externalIdentity.google.enabled === true,
});

/** Client ID OAuth (Web) do Google; vazio desabilita o provedor. */
export const GOOGLE_IDENTITY_CLIENT_ID = new InjectionToken<string>('GOOGLE_IDENTITY_CLIENT_ID', {
  providedIn: 'root',
  factory: () => environment.externalIdentity.google.clientId,
});

/**
 * Sempre `continue_with`: texto genérico alinhado ao Microsoft ("Continuar com…").
 * `size: medium` abaixo desativa o botão personalizado (nome/foto/e-mail da sessão Google).
 */
const BUTTON_TEXT: Readonly<Record<ExternalSignInMode, GoogleButtonConfiguration['text']>> = {
  signin: 'continue_with',
  signup: 'continue_with',
  link: 'continue_with',
  reauth: 'continue_with',
};

const CONTEXT: Readonly<Record<ExternalSignInMode, GoogleIdConfiguration['context']>> = {
  signin: 'signin',
  signup: 'signup',
  link: 'use',
  reauth: 'use',
};

/** Remove barras finais sem regex para evitar backtracking superlinear. */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === '/') {
    end--;
  }
  return end === value.length ? value : value.slice(0, end);
}

/** Converte a cultura da UI no locale aceito pelo botão do Google. */
export function toGoogleLocale(locale: string): string {
  if (locale.startsWith('pt')) {
    return 'pt-BR';
  }
  if (locale.startsWith('es')) {
    return 'es';
  }
  return 'en';
}

/**
 * Implementação Google Identity Services (botão oficial em popup + FedCM).
 * Botão sempre genérico (`size: medium` + `continue_with`) — sem nome/foto/e-mail da sessão Google.
 * Somente a credencial (`id_token`) é repassada; o token não é decodificado na UI.
 */
@Injectable({ providedIn: 'root' })
export class GoogleIdentityClient implements ExternalIdentityClient {
  readonly provider = 'Google' as const;

  private readonly enabled = inject(GOOGLE_IDENTITY_ENABLED) === true;
  private readonly clientId = (inject(GOOGLE_IDENTITY_CLIENT_ID) ?? '').trim();
  private readonly apiBaseUrl = trimTrailingSlashes(
    (inject(API_BASE_URL, { optional: true }) ?? '').trim(),
  );
  private readonly scriptLoader = inject(GoogleIdentityScriptLoader);
  private readonly document = inject(DOCUMENT);

  isEnabled(): boolean {
    return this.enabled && this.clientId.length > 0;
  }

  /**
   * O GIS mantém um único callback global por página: o último botão renderizado recebe a credencial.
   * As telas exibem no máximo um botão por provedor ao mesmo tempo.
   */
  async renderButton(
    host: HTMLElement,
    options: ExternalButtonOptions,
    onIdToken: (idToken: string) => void,
  ): Promise<void> {
    if (!this.isEnabled()) {
      throw new Error('Google sign-in is not configured.');
    }

    if (options.signal?.aborted) {
      return;
    }

    const google = await this.scriptLoader.load();
    if (options.signal?.aborted) {
      return;
    }

    const callbackUri = this.apiBaseUrl
      ? `${this.apiBaseUrl}/api/v1/auth/external/google/callback`
      : '';
    const useRedirect =
      options.uxMode === 'redirect' &&
      (options.mode === 'signin' || options.mode === 'signup') &&
      callbackUri.length > 0;

    if (useRedirect) {
      google.accounts.id.initialize({
        client_id: this.clientId,
        ux_mode: 'redirect',
        login_uri: callbackUri,
        auto_select: false,
        use_fedcm_for_button: false,
        context: CONTEXT[options.mode],
      });
    } else {
      google.accounts.id.initialize({
        client_id: this.clientId,
        callback: (response) => {
          if (typeof response?.credential === 'string' && response.credential.length > 0) {
            onIdToken(response.credential);
          }
        },
        ux_mode: 'popup',
        auto_select: false,
        use_fedcm_for_button: true,
        context: CONTEXT[options.mode],
      });
    }

    // `medium` (ou `small` / width < 200) impede o botão personalizado do GIS
    // ("Fazer login como…"); mantém rótulo genérico como o botão Microsoft.
    google.accounts.id.renderButton(host, {
      type: 'standard',
      theme: options.theme === 'dark' ? 'filled_black' : 'outline',
      size: 'medium',
      shape: 'rectangular',
      logo_alignment: options.theme === 'dark' ? 'left' : 'center',
      text: BUTTON_TEXT[options.mode],
      locale: toGoogleLocale(options.locale),
      ...(options.width ? { width: options.width } : {}),
    });
  }

  dispose(): void {
    const view = this.document.defaultView as (Window & WindowWithGoogleIdentity) | null;
    view?.google?.accounts?.id?.cancel();
  }
}
