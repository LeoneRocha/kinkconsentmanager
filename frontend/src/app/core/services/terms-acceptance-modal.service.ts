import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, map, Observable, of, shareReplay, tap } from 'rxjs';
import { APP_ROUTE_COMMANDS } from '../routes';
import { sanitizeReturnUrl } from '../utils/return-url.helper';
import {
  TermsAcceptanceDialogComponent,
  TermsAcceptanceDialogData,
} from '../../shared/components/terms-acceptance-dialog';
import { TermsReaderDialogComponent } from '../../shared/components/terms-reader-dialog';
import { AccountApiService } from './account-api.service';
import { AuthService } from './auth.service';
import { I18nService } from './i18n.service';
import { TERMS_ACCEPTANCE_CONFIG } from './terms-acceptance.config';
import { UiFeedbackHostService } from './ui-feedback-host.service';

/**
 * Orquestra os modais reutilizáveis de leitura e aceitação dos Termos de Uso.
 * Mantém os componentes de modal desacoplados dos serviços de autenticação/conta.
 */
@Injectable({ providedIn: 'root' })
export class TermsAcceptanceModalService {
  private readonly authService = inject(AuthService);
  private readonly accountApi = inject(AccountApiService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly termsConfig = inject(TERMS_ACCEPTANCE_CONFIG);
  private readonly router = inject(Router);

  private activeAcceptance$: Observable<boolean> | null = null;

  /**
   * Abre o popup de leitura dos Termos de Uso reutilizando o componente de termos.
   */
  openTermsReader(): void {
    this.feedback.openCustomModal({
      component: TermsReaderDialogComponent,
      config: {
        width: 'min(94vw, 46rem)',
        maxWidth: '94vw',
        ariaLabel: this.i18n.translateUi('termsPageTitle'),
      },
    });
  }

  /**
   * Garante que o usuário autenticado tenha aceito a versão vigente dos Termos de Uso.
   * Visitantes anônimos ou contas já com aceite retornam `of(true)` imediatamente.
   */
  ensureTermsAccepted(): Observable<boolean> {
    if (!this.termsConfig.enabled || !this.authService.needsTermsAcceptance?.()) {
      return of(true);
    }

    if (this.activeAcceptance$) {
      return this.activeAcceptance$;
    }

    const data: TermsAcceptanceDialogData = {
      onAccept: () =>
        this.accountApi
          .acceptTerms()
          .pipe(
            tap(() => this.feedback.success(this.i18n.translateUi('termsAcceptanceSavedSuccess'))),
          ),
      onReadTerms: () => this.openTermsReader(),
    };

    const ref = this.feedback.openCustomModal<
      TermsAcceptanceDialogComponent,
      TermsAcceptanceDialogData,
      boolean
    >({
      component: TermsAcceptanceDialogComponent,
      config: {
        width: 'min(94vw, 42rem)',
        maxWidth: '94vw',
        disableClose: false,
        ariaLabel: this.i18n.translateUi('termsAcceptanceDialogTitle'),
        data,
      },
    });

    this.activeAcceptance$ = ref.afterClosed().pipe(
      map((accepted) => accepted === true || !this.authService.needsTermsAcceptance()),
      finalize(() => {
        this.activeAcceptance$ = null;
      }),
      shareReplay(1),
    );

    return this.activeAcceptance$;
  }

  /**
   * Executa a rotina pós-login imediatamente quando o usuário já aceitou os termos,
   * ou redireciona para a tela centralizada `/terms/accept` sem entrar no painel antes do aceite.
   */
  handlePostLoginTerms(
    hasAccepted: boolean | undefined,
    onAccepted: () => void,
    returnUrl?: string,
  ): void {
    if (
      !this.termsConfig.enabled ||
      hasAccepted === true ||
      !this.authService.needsTermsAcceptance?.()
    ) {
      onAccepted();
      return;
    }

    const safeReturnUrl = sanitizeReturnUrl(returnUrl) ?? undefined;

    void this.router.navigate([...APP_ROUTE_COMMANDS.termsAccept], {
      queryParams: safeReturnUrl ? { returnUrl: safeReturnUrl } : undefined,
      replaceUrl: true,
    });
  }
}
