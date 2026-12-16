import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ExternalIdentityRegistry } from '../../../../core/external-identity';
import { EXTERNAL_PROVIDER_NAME_KEY, ExternalIdentityProvider } from '../../../../core/models';
import { I18nService } from '../../../../core/services';
import { ExternalSignInButtonComponent } from '../../../../shared/components/external-sign-in-button';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Bloco de reautenticação no provedor externo (id_token novo) usado antes de ações destrutivas de contas sem senha:
 * exclusão de conta e desvínculo da última forma de login. Mostra o botão do provedor, o estado "confirmado" ou o
 * aviso de indisponibilidade (ex.: Microsoft com MSAL desligado). Nunca persiste o token: apenas o emite.
 */
@Component({
  selector: 'app-external-reauth-field',
  imports: [ExternalSignInButtonComponent, SchemaTranslatePipe],
  templateUrl: './external-reauth-field.component.html',
  styleUrl: './external-reauth-field.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExternalReauthFieldComponent {
  private readonly registry = inject(ExternalIdentityRegistry);
  private readonly i18n = inject(I18nService);

  /** Provedor usado na reautenticação; `null` quando a conta não tem vínculo. */
  readonly provider = input<ExternalIdentityProvider | null>(null);
  /** Reautenticação já concluída (token em mãos do componente pai). */
  readonly done = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  /** Prefixo dos `data-testid` (`<prefixo>-reauth`, `-reauth-done`, `-reauth-unavailable`, `-reauth-popup-error`). */
  readonly testIdPrefix = input<string>('external');

  readonly idToken = output<string>();

  protected readonly popupFailed = signal(false);

  protected readonly available = computed(() => {
    const provider = this.provider();
    return provider !== null && this.registry.canObtainFreshToken(provider);
  });

  protected readonly providerName = computed(() => {
    this.i18n.currentLang();
    const provider = this.provider();
    return provider ? this.i18n.translateUi(EXTERNAL_PROVIDER_NAME_KEY[provider]) : '';
  });

  protected onToken(idToken: string): void {
    this.popupFailed.set(false);
    this.idToken.emit(idToken);
  }

  protected onAuthError(): void {
    this.popupFailed.set(true);
  }
}
