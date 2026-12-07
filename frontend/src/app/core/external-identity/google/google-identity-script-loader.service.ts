import { DOCUMENT } from '@angular/common';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { GoogleIdentityNamespace, WindowWithGoogleIdentity } from './google-identity.types';

export const GOOGLE_IDENTITY_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

/** Tempo máximo para carregar o script GIS antes de considerar o provedor indisponível. */
export const GOOGLE_IDENTITY_SCRIPT_TIMEOUT_MS = new InjectionToken<number>(
  'GOOGLE_IDENTITY_SCRIPT_TIMEOUT_MS',
  { providedIn: 'root', factory: () => 10_000 },
);

/**
 * Carrega sob demanda (uma única vez) o script do Google Identity Services; nada de `<script>` global no `index.html`.
 */
@Injectable({ providedIn: 'root' })
export class GoogleIdentityScriptLoader {
  private readonly document = inject(DOCUMENT);
  private readonly timeoutMs = inject(GOOGLE_IDENTITY_SCRIPT_TIMEOUT_MS);
  private loading: Promise<GoogleIdentityNamespace> | null = null;

  load(): Promise<GoogleIdentityNamespace> {
    const existing = this.currentNamespace();
    if (existing) {
      return Promise.resolve(existing);
    }

    if (!this.loading) {
      this.loading = this.injectScript().catch((error: unknown) => {
        this.loading = null;
        throw error;
      });
    }

    return this.loading;
  }

  private injectScript(): Promise<GoogleIdentityNamespace> {
    const view = this.document.defaultView;
    if (!view) {
      return Promise.reject(new Error('Google Identity Services requires a browser window.'));
    }

    return new Promise<GoogleIdentityNamespace>((resolve, reject) => {
      const script = this.document.createElement('script');
      script.src = GOOGLE_IDENTITY_SCRIPT_URL;
      script.async = true;
      script.defer = true;

      const timer = view.setTimeout(() => {
        cleanup();
        script.remove();
        reject(new Error('Google Identity Services script load timed out.'));
      }, this.timeoutMs);

      const cleanup = () => {
        view.clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
      };

      script.onload = () => {
        cleanup();
        const namespace = this.currentNamespace();
        if (namespace) {
          resolve(namespace);
        } else {
          script.remove();
          reject(new Error('Google Identity Services did not initialize.'));
        }
      };

      script.onerror = () => {
        cleanup();
        script.remove();
        reject(new Error('Google Identity Services script failed to load.'));
      };

      this.document.head.appendChild(script);
    });
  }

  private currentNamespace(): GoogleIdentityNamespace | null {
    const view = this.document.defaultView as (Window & WindowWithGoogleIdentity) | null;
    return view?.google?.accounts?.id ? view.google : null;
  }
}
