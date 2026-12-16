import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ExternalIdentityRegistry } from '../../../core/external-identity';
import {
  EXTERNAL_PROVIDER_NAME_KEY,
  ExternalAuthUxMode,
  ExternalIdentityProvider,
  ExternalSignInMode,
} from '../../../core/models';
import { I18nService, ThemeService } from '../../../core/services';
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
  private readonly themeService = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly provider = input.required<ExternalIdentityProvider>();
  readonly mode = input<ExternalSignInMode>('signin');
  readonly uxMode = input<ExternalAuthUxMode>('popup');
  readonly disabled = input<boolean>(false);

  readonly idToken = output<string>();
  /** Falha inesperada do provedor após o clique (ex.: erro do popup); cancelamento do usuário não emite. */
  readonly authError = output<void>();

  private readonly host = viewChild<ElementRef<HTMLElement>>('providerHost');

  protected readonly client = computed(() => this.registry.get(this.provider()));
  protected readonly state = signal<ButtonState>('loading');
  protected readonly providerName = computed(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi(EXTERNAL_PROVIDER_NAME_KEY[this.provider()]);
  });

  private initialized = false;
  private destroyed = false;
  private renderAbort: AbortController | null = null;
  private renderGeneration = 0;

  constructor() {
    afterNextRender(() => {
      this.initialized = true;
      void this.render();
    });

    effect(() => {
      this.i18n.currentLang();
      this.themeService.isDark();
      this.uxMode();
      if (!this.initialized || this.destroyed) {
        return;
      }
      untracked(() => {
        void this.render();
      });
    });

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.renderAbort?.abort();
      this.renderAbort = null;
      this.client()?.dispose();
    });
  }

  protected retry(): void {
    void this.render();
  }

  private async render(): Promise<void> {
    const client = this.client();
    const host = this.host()?.nativeElement;
    if (!client || !host || this.destroyed) {
      return;
    }

    this.renderAbort?.abort();
    const controller = new AbortController();
    this.renderAbort = controller;
    const generation = ++this.renderGeneration;

    host.replaceChildren();
    this.state.set('loading');
    try {
      const measured = Math.floor(host.clientWidth || host.parentElement?.clientWidth || 0);
      const width = measured > 0 ? Math.min(400, Math.max(200, measured)) : 280;
      await client.renderButton(
        host,
        {
          mode: this.mode(),
          locale: this.i18n.currentLang(),
          width,
          theme: this.themeService.isDark() ? 'dark' : 'light',
          uxMode: this.uxMode(),
          signal: controller.signal,
          onError: () => {
            if (!this.destroyed) {
              this.authError.emit();
            }
          },
        },
        (token) => {
          if (!this.destroyed && !this.disabled()) {
            this.idToken.emit(token);
          }
        },
      );
      if (!this.destroyed && !controller.signal.aborted && generation === this.renderGeneration) {
        this.state.set('ready');
      }
    } catch {
      if (!this.destroyed && !controller.signal.aborted && generation === this.renderGeneration) {
        this.state.set('error');
      }
    }
  }
}
