import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, switchMap, take } from 'rxjs';
import { ExternalIdentityRegistry } from '../../../../core/external-identity';
import {
  AccountApiError,
  EXTERNAL_PROVIDER_NAME_KEY,
  ExternalIdentityProvider,
} from '../../../../core/models';
import {
  AccountApiService,
  AuthService,
  I18nService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { ExternalSignInButtonComponent } from '../../../../shared/components/external-sign-in-button';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

interface LinkedAccountRow {
  readonly provider: ExternalIdentityProvider;
  readonly name: string;
  readonly linked: boolean;
  readonly canLink: boolean;
  readonly unlinkWouldLock: boolean;
}

/**
 * Painel "Contas vinculadas" do perfil: vincula/desvincula provedores externos. Nunca exibe dados do provedor
 * (e-mail, nome, foto) — apenas o status do vínculo.
 */
@Component({
  selector: 'app-linked-accounts-panel',
  imports: [ExternalSignInButtonComponent, SchemaTranslatePipe],
  templateUrl: './linked-accounts-panel.component.html',
  styleUrls: [
    '../change-password-panel/change-password-panel.component.scss',
    './linked-accounts-panel.component.scss',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkedAccountsPanelComponent {
  private readonly registry = inject(ExternalIdentityRegistry);
  private readonly accountApi = inject(AccountApiService);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly enabledProviders = this.registry.enabledProviders();

  protected readonly busyProvider = signal<ExternalIdentityProvider | null>(null);
  protected readonly serverError = signal<string | null>(null);

  protected readonly rows = computed<LinkedAccountRow[]>(() => {
    this.i18n.currentLang();
    const user = this.auth.user();
    const linked = user?.linkedProviders ?? [];
    const hasPassword = user?.hasPassword !== false;
    const providers = [...new Set<ExternalIdentityProvider>([...this.enabledProviders, ...linked])];

    return providers.map((provider) => ({
      provider,
      name: this.i18n.translateUi(EXTERNAL_PROVIDER_NAME_KEY[provider]),
      linked: linked.includes(provider),
      canLink: provider === 'Google' && this.enabledProviders.includes(provider),
      unlinkWouldLock: !hasPassword && linked.length <= 1,
    }));
  });

  protected readonly isVisible = computed(() => this.rows().length > 0);

  constructor() {
    if (this.auth.isAuthenticated()) {
      this.accountApi
        .refreshCurrentUser()
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({ error: () => undefined });
    }
  }

  protected link(provider: ExternalIdentityProvider, idToken: string): void {
    if (this.busyProvider()) {
      return;
    }

    this.serverError.set(null);
    this.busyProvider.set(provider);
    this.accountApi
      .linkExternalProvider(provider, idToken)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busyProvider.set(null);
          this.feedback.success(
            this.i18n.translateProfile('account.linkedAccounts.linkSuccess', {
              provider: this.providerName(provider),
            }),
          );
        },
        error: (err: unknown) => this.handleError(err),
      });
  }

  protected unlink(row: LinkedAccountRow): void {
    if (this.busyProvider() || row.unlinkWouldLock) {
      return;
    }

    this.serverError.set(null);
    this.feedback
      .confirm({
        title: this.i18n.translateProfile('account.linkedAccounts.unlinkConfirmTitle', {
          provider: row.name,
        }),
        message: this.i18n.translateProfile('account.linkedAccounts.unlinkConfirmMessage', {
          provider: row.name,
        }),
        confirmLabel: this.i18n.translateProfile('account.linkedAccounts.unlink'),
        cancelLabel: this.i18n.translateProfile('account.linkedAccounts.cancel'),
        danger: true,
      })
      .pipe(
        take(1),
        filter((confirmed) => confirmed),
        switchMap(() => {
          this.busyProvider.set(row.provider);
          return this.accountApi.unlinkExternalProvider(row.provider);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.busyProvider.set(null);
          this.feedback.success(
            this.i18n.translateProfile('account.linkedAccounts.unlinkSuccess', {
              provider: row.name,
            }),
          );
        },
        error: (err: unknown) => this.handleError(err),
      });
  }

  private handleError(err: unknown): void {
    this.busyProvider.set(null);
    const message =
      err instanceof AccountApiError
        ? err.message
        : this.i18n.translateProfile('account.linkedAccounts.errorFallback');
    this.serverError.set(message);
    this.feedback.error(message);
  }

  private providerName(provider: ExternalIdentityProvider): string {
    return this.i18n.translateUi(EXTERNAL_PROVIDER_NAME_KEY[provider]);
  }
}
