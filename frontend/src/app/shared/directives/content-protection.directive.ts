import { Directive, HostListener, input } from '@angular/core';

/**
 * Aplica proteção dissuasória de conteúdo no elemento hospedeiro quando ativa:
 * impede cópia (`copy`), menu de contexto (`contextmenu`) e arraste (`dragstart`).
 * Não conhece regras de checklist ou compartilhamento.
 */
@Directive({
  selector: '[appContentProtection]',
})
export class ContentProtectionDirective {
  /** Ativa ou desativa a interceptação de eventos de cópia, menu de contexto e arraste. */
  readonly appContentProtection = input<boolean>(false);

  /** Cancela a cópia quando a proteção está ativa. */
  @HostListener('copy', ['$event'])
  protected onCopy(event: Event): void {
    this.preventIfProtected(event);
  }

  /** Cancela o menu de contexto quando a proteção está ativa. */
  @HostListener('contextmenu', ['$event'])
  protected onContextMenu(event: Event): void {
    this.preventIfProtected(event);
  }

  /** Cancela o início de arraste quando a proteção está ativa. */
  @HostListener('dragstart', ['$event'])
  protected onDragStart(event: Event): void {
    this.preventIfProtected(event);
  }

  private preventIfProtected(event: Event): void {
    if (this.appContentProtection()) {
      event.preventDefault();
    }
  }
}
