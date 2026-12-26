import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { filter, Observable, switchMap, take } from 'rxjs';
import {
  ExternalIdentityRegistry,
  MicrosoftMsalLinkClient,
  MULTIPLE_EXTERNAL_LINKS_ENABLED,
} from '../../../../core/external-identity';
import {
  AccountApiError,
  AuthUser,
  EXTERNAL_PROVIDER_NAME_KEY,
  ExternalIdentityProvider,
  UnlinkAccountDeletionConfirmation,
} from '../../../../core/models';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccountApiService,
  AuthService,
  ChecklistSessionService,
  I18nService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { ExternalSignInButtonComponent } from '../../../../shared/components/external-sign-in-button';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { ExternalReauthFieldComponent } from '../external-reauth-field';

/** Mesma palavra exigida pela exclusão de conta (`delete-account-panel`). */
const DELETE_CONFIRMATION_WORD = 'DELETE';

interface LinkedAccountRow {
  readonly provider: ExternalIdentityProvider;
  readonly name: string;
  readonly linked: boolean;
  readonly canLink: boolean;
  /** Desvincular este provedor deixaria a conta sem senha e sem vínculo (a conta seria excluída). */
  readonly unlinkDeletesAccount: boolean;
}

/** Ação de desvínculo aguardando a confirmação de exclusão da conta. */
type PendingUnlink =
  { readonly kind: 'one'; readonly provider: ExternalIdentityProvider } | { readonly kind: 'all' };

/**
 * Painel "Contas vinculadas" do perfil: vincula/desvincula provedores externos (por linha ou todos de uma vez).
 * Nunca exibe dados do provedor (e-mail, nome, foto) — apenas o status do vínculo. Quando a ação deixaria uma conta
 * sem senha e sem vínculo, exige o mesmo nível da exclusão de conta: aviso, palavra `DELETE` e novo login no provedor.
 */
@Component({
  selector: 'app-linked-accounts-panel',
  imports: [ExternalSignInButtonComponent, ExternalReauthFieldComponent, SchemaTranslatePipe],
  templateUrl: './linked-accounts-panel.component.html',
  styleUrls: [
    '../change-password-panel/change-password-panel.component.scss',
    '../delete-account-panel/delete-account-panel.component.scss',
    './linked-accounts-panel.component.scss',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkedAccountsPanelComponent {
  private readonly registry = inject(ExternalIdentityRegistry);
  private readonly accountApi = inject(AccountApiService);
  private readonly auth = inject(AuthService);
  private readonly checklistSession = inject(ChecklistSessionService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly multipleLinksEnabled = inject(MULTIPLE_EXTERNAL_LINKS_ENABLED) === true;
  private readonly msalEnabled = inject(MicrosoftMsalLinkClient).isEnabled();

  private readonly enabledProviders = this.registry.enabledProviders();
  private readonly dialogRef = viewChild<ElementRef<HTMLElement>>('deletionDialog');

  protected readonly busy = signal(false);
  protected readonly serverError = signal<string | null>(null);

  /** Ação aguardando confirmação de exclusão da conta; `null` com o diálogo fechado. */
  protected readonly pendingUnlink = signal<PendingUnlink | null>(null);
  protected readonly dialogError = signal<string | null>(null);
  protected readonly reauthToken = signal<string | null>(null);
  protected readonly confirmationText = signal('');
  protected readonly understood = signal(false);

  private readonly linkedProviders = computed(() => this.auth.user()?.linkedProviders ?? []);
  private readonly hasPassword = computed(() => this.auth.user()?.hasPassword !== false);

  protected readonly rows = computed<LinkedAccountRow[]>(() => {
    this.i18n.currentLang();
    const linked = this.linkedProviders();
    const providers = [...new Set<ExternalIdentityProvider>([...this.enabledProviders, ...linked])];

    return providers.map((provider) => ({
      provider,
      name: this.providerName(provider),
      linked: linked.includes(provider),
      canLink: this.canLinkProvider(provider, linked),
      unlinkDeletesAccount: linked.includes(provider) && !this.hasPassword() && linked.length <= 1,
    }));
  });

  protected readonly isVisible = computed(() => this.rows().length > 0);
  protected readonly hasLinks = computed(() => this.linkedProviders().length > 0);
  protected readonly unlinkAllDeletesAccount = computed(
    () => this.hasLinks() && !this.hasPassword(),
  );

  /** Provedor da reautenticação: o primeiro vínculo que consegue emitir um id_token novo neste ambiente. */
  protected readonly reauthProvider = computed<ExternalIdentityProvider | null>(() => {
    const linked = this.linkedProviders();
    return linked.find((p) => this.registry.canObtainFreshToken(p)) ?? linked[0] ?? null;
  });

  protected readonly canConfirmDeletion = computed(
    () =>
      !this.busy() &&
      this.reauthToken() !== null &&
      this.confirmationText().trim() === DELETE_CONFIRMATION_WORD &&
      this.understood(),
  );

  constructor() {
    if (this.auth.isAuthenticated()) {
      this.accountApi
        .refreshCurrentUser()
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({ error: () => undefined });
    }
  }

  protected link(provider: ExternalIdentityProvider, idToken: string): void {
    if (this.busy()) {
      return;
    }

    this.serverError.set(null);
    this.busy.set(true);
    this.accountApi
      .linkExternalProvider(provider, idToken)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.feedback.success(
            this.i18n.translateProfile('account.linkedAccounts.linkSuccess', {
              provider: this.providerName(provider),
            }),
          );
        },
        error: (err: unknown) => this.handleError(err),
      });
  }

  /** Falha inesperada do popup do provedor ao vincular (cancelar o popup não chega aqui). */
  protected onLinkPopupError(): void {
    this.serverError.set(this.i18n.translateProfile('account.linkedAccounts.popupError'));
  }

  protected unlink(row: LinkedAccountRow): void {
    if (this.busy()) {
      return;
    }
    this.requestUnlink({ kind: 'one', provider: row.provider }, row.unlinkDeletesAccount);
  }

  protected unlinkAll(): void {
    if (this.busy() || !this.hasLinks()) {
      return;
    }
    this.requestUnlink({ kind: 'all' }, this.unlinkAllDeletesAccount());
  }

  protected onReauthToken(idToken: string): void {
    this.dialogError.set(null);
    this.reauthToken.set(idToken);
  }

  protected onConfirmationInput(event: Event): void {
    this.confirmationText.set((event.target as HTMLInputElement).value);
  }

  protected onUnderstoodChange(event: Event): void {
    this.understood.set((event.target as HTMLInputElement).checked);
  }

  protected closeDialog(): void {
    if (this.busy()) {
      return;
    }
    this.resetDialog();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeDialog();
    }
  }

  protected onEscapeKey(event: Event): void {
    event.preventDefault();
    this.closeDialog();
  }

  protected confirmAccountDeletion(): void {
    const pending = this.pendingUnlink();
    const provider = this.reauthProvider();
    const idToken = this.reauthToken();
    if (!this.canConfirmDeletion() || !pending || !provider || !idToken) {
      return;
    }

    const confirmation: UnlinkAccountDeletionConfirmation = {
      externalProvider: provider,
      externalIdToken: idToken,
    };

    this.dialogError.set(null);
    this.busy.set(true);
    // Lido antes da chamada: depois da exclusão a sessão pode já não ter usuário.
    const accountId = this.auth.user()?.id;
    // Sem `takeUntilDestroyed`: confirmada a exclusão, o apagamento roda mesmo com a tela destruída.
    this.callUnlink(pending, confirmation)
      .pipe(take(1))
      .subscribe({
        next: (user) => {
          this.busy.set(false);
          this.resetDialog();
          if (user.accountDeleted === true) {
            this.finishAccountDeletion(accountId);
          }
        },
        error: (err: unknown) => {
          if (this.destroyRef.destroyed) {
            return;
          }
          this.busy.set(false);
          this.reauthToken.set(null);
          this.dialogError.set(this.errorMessage(err));
        },
      });
  }

  private requestUnlink(pending: PendingUnlink, deletesAccount: boolean): void {
    this.serverError.set(null);

    if (deletesAccount) {
      this.openDialog(pending);
      return;
    }

    const names =
      pending.kind === 'one'
        ? [this.providerName(pending.provider)]
        : this.linkedProviders().map((p) => this.providerName(p));
    const listed = names.join(', ');
    const accountId = this.auth.user()?.id;
    const prefix =
      pending.kind === 'one'
        ? 'account.linkedAccounts.unlinkConfirm'
        : 'account.linkedAccounts.unlinkAllConfirm';

    this.feedback
      .confirm({
        title: this.i18n.translateProfile(`${prefix}Title`, { provider: listed }),
        message: this.i18n.translateProfile(`${prefix}Message`, { provider: listed }),
        confirmLabel: this.i18n.translateProfile(
          pending.kind === 'one'
            ? 'account.linkedAccounts.unlink'
            : 'account.linkedAccounts.unlinkAll',
        ),
        cancelLabel: this.i18n.translateProfile('account.linkedAccounts.cancel'),
        danger: true,
      })
      .pipe(
        take(1),
        filter((confirmed) => confirmed),
        // Antes do `switchMap`: a destruição desiste do diálogo, nunca de um desvínculo já enviado.
        takeUntilDestroyed(this.destroyRef),
        switchMap(() => {
          this.busy.set(true);
          return this.callUnlink(pending);
        }),
      )
      .subscribe({
        next: (user) => {
          this.busy.set(false);
          if (user.accountDeleted === true) {
            this.finishAccountDeletion(accountId);
            return;
          }
          if (this.destroyRef.destroyed) {
            return;
          }
          this.feedback.success(
            this.i18n.translateProfile(
              pending.kind === 'one'
                ? 'account.linkedAccounts.unlinkSuccess'
                : 'account.linkedAccounts.unlinkAllSuccess',
              { provider: listed },
            ),
          );
        },
        error: (err: unknown) => {
          if (!this.destroyRef.destroyed) {
            this.handleError(err);
          }
        },
      });
  }

  private callUnlink(
    pending: PendingUnlink,
    confirmation?: UnlinkAccountDeletionConfirmation,
  ): Observable<AuthUser> {
    if (pending.kind === 'one') {
      return confirmation
        ? this.accountApi.unlinkExternalProvider(pending.provider, confirmation)
        : this.accountApi.unlinkExternalProvider(pending.provider);
    }
    return confirmation
      ? this.accountApi.unlinkAllExternalProviders(confirmation)
      : this.accountApi.unlinkAllExternalProviders();
  }

  private openDialog(pending: PendingUnlink): void {
    this.dialogError.set(null);
    this.reauthToken.set(null);
    this.confirmationText.set('');
    this.understood.set(false);
    this.pendingUnlink.set(pending);
    queueMicrotask(() => {
      this.dialogRef()?.nativeElement.focus();
    });
  }

  private resetDialog(): void {
    this.pendingUnlink.set(null);
    this.dialogError.set(null);
    this.reauthToken.set(null);
    this.confirmationText.set('');
    this.understood.set(false);
  }

  /** A conta foi apagada pelo desvínculo: mesmo encerramento da exclusão de conta (limpa sessão e volta ao início). */
  private finishAccountDeletion(accountId: number | undefined): void {
    // Outra conta entrou enquanto a resposta não vinha: a sessão e os dados dela ficam.
    const currentId = this.auth.user()?.id;
    const isReplaced = currentId !== undefined && currentId !== accountId;
    if (!isReplaced) {
      this.checklistSession.clearSessionCaches();
      this.auth.clearSession();
    }
    if (accountId !== undefined) {
      this.checklistSession.purgeAccountStorage(accountId);
    }
    this.feedback.success(this.i18n.translateProfile('account.delete.success'));
    if (isReplaced || this.destroyRef.destroyed) {
      return;
    }
    this.router
      .navigate([...APP_ROUTE_COMMANDS.landing], { replaceUrl: true })
      .catch(() => undefined);
  }

  /** Vincular exige provedor ativo, ainda não vinculado, flag de múltiplos vínculos (ou conta sem vínculo) e MSAL para Microsoft. */
  private canLinkProvider(
    provider: ExternalIdentityProvider,
    linked: readonly ExternalIdentityProvider[],
  ): boolean {
    return (
      this.enabledProviders.includes(provider) &&
      !linked.includes(provider) &&
      (this.multipleLinksEnabled || linked.length === 0) &&
      (provider !== 'Microsoft' || this.msalEnabled)
    );
  }

  private handleError(err: unknown): void {
    this.busy.set(false);
    const message = this.errorMessage(err);
    this.serverError.set(message);
    this.feedback.error(message);
  }

  private errorMessage(err: unknown): string {
    return err instanceof AccountApiError
      ? err.message
      : this.i18n.translateProfile('account.linkedAccounts.errorFallback');
  }

  private providerName(provider: ExternalIdentityProvider): string {
    return this.i18n.translateUi(EXTERNAL_PROVIDER_NAME_KEY[provider]);
  }
}
