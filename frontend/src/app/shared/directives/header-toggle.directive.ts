import { Directive, ElementRef, HostListener, inject, output } from '@angular/core';

/** Seletor dos elementos interativos cujo clique não deve acionar o cabeçalho. */
const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [role="button"]';

/**
 * Faz o clique em qualquer ponto não interativo do cabeçalho de uma seção recolhível emitir
 * `headerToggle`. Cliques em botões, links ou campos internos (inclusive o próprio botão de
 * expandir/ocultar) são ignorados, evitando duplo toggle. O botão continua sendo o único alvo
 * de foco e de teclado.
 */
@Directive({
  selector: '[appHeaderToggle]',
  host: { '[class.header-toggle]': 'true' },
})
export class HeaderToggleDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Emite quando o usuário clica em uma área não interativa do cabeçalho. */
  readonly headerToggle = output<void>();

  @HostListener('click', ['$event'])
  protected onClick(event: Event): void {
    const target = event.target;
    if (target instanceof Element) {
      const interactive = target.closest(INTERACTIVE_SELECTOR);
      if (interactive !== null && this.host.nativeElement.contains(interactive)) {
        return;
      }
    }
    this.headerToggle.emit();
  }
}
