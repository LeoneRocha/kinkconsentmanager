import { effect, inject, Injectable, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { isTermsRequiredUrl } from '../guards/terms-acceptance-routes';
import { APP_ROUTE_COMMANDS } from '../routes';
import { AuthService } from './auth.service';

/**
 * Reage à autenticação tardia: se o guard liberou a rota protegida (ex.: timeout da sessão) e depois a sessão
 * chega com os Termos de Uso pendentes (`needsTermsAcceptance`), leva o usuário à tela de aceite preservando `returnUrl`.
 * Complementa o `termsAcceptanceGuard`, que só roda na navegação.
 */
@Injectable({ providedIn: 'root' })
export class TermsAcceptanceRedirectService {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      if (!this.auth.needsTermsAcceptance()) {
        return;
      }

      untracked(() => {
        const currentUrl = this.router.url;
        if (!isTermsRequiredUrl(currentUrl)) {
          return;
        }

        this.router
          .navigate([...APP_ROUTE_COMMANDS.termsAccept], {
            queryParams: { returnUrl: currentUrl },
            replaceUrl: true,
          })
          .catch(() => undefined);
      });
    });
  }
}
