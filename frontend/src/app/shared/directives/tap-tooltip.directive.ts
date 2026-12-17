import { DestroyRef, Directive, effect, HostListener, inject, input } from '@angular/core';
import { MatTooltip, TooltipPosition } from '@angular/material/tooltip';
import { UI_BEHAVIOR_CONFIG } from '../../core/config/ui-behavior.config';

/**
 * Mostra um tooltip ao clicar ou tocar no elemento e o esconde sozinho depois de
 * `uiMotion.tapTooltipDisplayMs` (`ui-behavior.json`). Serve para quem não tem hover (celular e PWA).
 *
 * Fora do clique, o tooltip do Material fica desligado, então o `title` nativo continua valendo no hover
 * do desktop sem tooltip duplicado. Os gestos de toque do Material ficam desligados (sem long press e sem
 * bloquear a seleção), e o clique continua propagando: um link pai segue navegando normalmente.
 */
@Directive({
  selector: '[appTapTooltip]',
  hostDirectives: [MatTooltip],
})
export class TapTooltipDirective {
  private readonly tooltip = inject(MatTooltip);
  private readonly defaultDisplayMs = inject(UI_BEHAVIOR_CONFIG).uiMotion.tapTooltipDisplayMs;

  /** Texto exibido no tooltip (já traduzido). Vazio não abre nada. */
  readonly appTapTooltip = input<string | null | undefined>('');
  /** Posição do tooltip em relação ao elemento. */
  readonly tapTooltipPosition = input<TooltipPosition>('below');
  /** Tempo de exibição em ms; sem valor, usa `uiMotion.tapTooltipDisplayMs`. */
  readonly tapTooltipDisplayMs = input<number | null>(null);

  private hideTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.tooltip.touchGestures = 'off';
    this.tooltip.disabled = true;

    effect(() => {
      this.tooltip.message = this.appTapTooltip() ?? '';
      this.tooltip.position = this.tapTooltipPosition();
    });

    inject(DestroyRef).onDestroy(() => this.clearHideTimer());
  }

  /** Abre o tooltip e reinicia a contagem para escondê-lo. */
  @HostListener('click')
  protected onClick(): void {
    if ((this.appTapTooltip() ?? '').trim().length === 0) {
      return;
    }
    const displayMs = this.resolveDisplayMs();
    this.clearHideTimer();
    // Tirar o mouse (ou rolar) não fecha antes da hora: o Material só agenda o hide para depois de
    // `displayMs`, e o temporizador abaixo fecha exatamente no prazo contado a partir do clique.
    this.tooltip.hideDelay = displayMs;
    this.tooltip.disabled = false;
    this.tooltip.show(0);
    this.hideTimer = setTimeout(() => {
      this.hideTimer = null;
      // Desligar esconde o tooltip na hora e devolve o hover ao `title` nativo.
      this.tooltip.disabled = true;
      this.tooltip.hideDelay = 0;
    }, displayMs);
  }

  private resolveDisplayMs(): number {
    const custom = this.tapTooltipDisplayMs();
    return custom !== null && custom > 0 ? custom : this.defaultDisplayMs;
  }

  private clearHideTimer(): void {
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }
}
