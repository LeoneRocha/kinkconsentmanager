import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { APP_ROUTE_COMMANDS } from '../routes';
import {
  AuthService,
  I18nService,
  TERMS_ACCEPTANCE_CONFIG,
  TermsAcceptanceModalService,
  UiFeedbackHostService,
} from '../services';

/**
 * Guard extensível que bloqueia o acesso a features autenticadas (checklist, perfil e futuras features)
 * enquanto o usuário conectado não aceitar os Termos de Uso vigentes.
 * Visitantes anônimos continuam com acesso livre ao fluxo local.
 */
export const termsAcceptanceGuard: CanActivateFn = () => {
  const termsConfig = inject(TERMS_ACCEPTANCE_CONFIG);
  const auth = inject(AuthService);
  const termsModal = inject(TermsAcceptanceModalService);
  const feedback = inject(UiFeedbackHostService);
  const i18n = inject(I18nService);
  const router = inject(Router);

  if (!termsConfig.enabled || !auth.isAuthenticated() || !auth.needsTermsAcceptance()) {
    return true;
  }

  return termsModal.ensureTermsAccepted().pipe(
    map((accepted) => {
      if (accepted) {
        return true;
      }

      feedback.warning(i18n.translateUi('termsAcceptanceBlockedNotice'));
      return router.navigated ? false : router.createUrlTree(APP_ROUTE_COMMANDS.dashboard);
    }),
  );
};
