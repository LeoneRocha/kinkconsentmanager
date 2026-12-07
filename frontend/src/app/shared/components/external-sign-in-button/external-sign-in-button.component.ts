import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ExternalIdentityRegistry } from '../../../core/external-identity';
import {
  EXTERNAL_PROVIDER_NAME_KEY,
  ExternalIdentityProvider,
  ExternalSignInMode,
} from '../../../core/models';
import { I18nService } from '../../../core/services';
import { SchemaTranslatePipe } from '../../pipes';

type ButtonState = 'loading' | 'ready' | 'error';

/**
 * Botão genérico de provedor externo: resolve o client no registry e renderiza o botão oficial do provedor.
 * Não renderiza nada quando o provedor está desabilitado. Emite o `id_token` sem decodificá-lo.
 */
@Component({
  selector: 'app-external-sign-in-button',
  imports: [SchemaTranslatePipe],
  templateUrl: './external-sign-in-button.component.html',
  styleUrl: './external-sign-in-button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExternalSignInButtonComponent {
  private readonly registry = inject(ExternalIdentityRegistry);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);

  readonly provider = input.required<ExternalIdentityProvider>();
  readonly mode = input<ExternalSignInMode>('signin');
  readonly disabled = input<boolean>(false);

  readonly idToken = output<string>();

  private readonly host = viewChild<ElementRef<HTMLElement>>('providerHost');

  protected readonly client = computed(() => this.registry.get(this.provider()));
  protected readonly state = signal<ButtonState>('loading');
  protected readonly providerName = computed(() =>
    this.i18n.translateUi(EXTERNAL_PROVIDER_NAME_KEY[this.provider()]),
  );

  constructor() {
    afterNextRender(() => {
      void this.render();
    });

    this.destroyRef.onDestroy(() => this.client()?.dispose());
  }

  protected retry(): void {
    void this.render();
  }

  private async render(): Promise<void> {
    const client = this.client();
    const host = this.host()?.nativeElement;
    if (!client || !host) {
      return;
    }

    this.state.set('loading');
    try {
      await client.renderButton(
        host,
        { mode: this.mode(), locale: this.i18n.currentLang(), width: 280 },
        (token) => {
          if (!this.disabled()) {
            this.idToken.emit(token);
          }
        },
      );
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
}
