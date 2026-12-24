import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, afterNextRender, inject, output } from '@angular/core';

/**
 * Emite quanto do elemento já passou pela tela (0 a 100), conforme a página rola, a janela muda de tamanho ou o conteúdo
 * abre e recolhe. No máximo um cálculo por quadro, e só emite quando o valor muda.
 */
@Directive({
  selector: '[appScrollPosition]',
})
export class ScrollPositionDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly view = inject(DOCUMENT).defaultView;

  /** Percentual do elemento que está na tela ou acima dela. */
  readonly appScrollPosition = output<number>();

  /** Quadro agendado para o próximo cálculo. */
  private frame: number | null = null;
  /** Último valor emitido. */
  private last: number | null = null;

  private readonly schedule = (): void => {
    this.frame ??= this.view?.requestAnimationFrame(() => this.measure()) ?? null;
  };

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const view = this.view;
      if (!view) {
        return;
      }
      view.addEventListener('scroll', this.schedule, { passive: true });
      view.addEventListener('resize', this.schedule);
      const observer =
        typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(this.schedule);
      observer?.observe(this.host.nativeElement);
      this.schedule();

      destroyRef.onDestroy(() => {
        view.removeEventListener('scroll', this.schedule);
        view.removeEventListener('resize', this.schedule);
        observer?.disconnect();
        if (this.frame !== null) {
          view.cancelAnimationFrame(this.frame);
        }
      });
    });
  }

  /** Calcula o percentual pela borda de baixo da janela e emite se mudou. */
  private measure(): void {
    this.frame = null;
    const { top, height } = this.host.nativeElement.getBoundingClientRect();
    const seen = height > 0 ? ((this.view?.innerHeight ?? 0) - top) / height : 1;
    const percentage = Math.round(Math.min(1, Math.max(0, seen)) * 1000) / 10;
    if (percentage !== this.last) {
      this.last = percentage;
      this.appScrollPosition.emit(percentage);
    }
  }
}
