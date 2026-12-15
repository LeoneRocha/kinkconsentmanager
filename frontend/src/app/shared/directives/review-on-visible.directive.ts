import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Directive,
  ElementRef,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';

/** Fração mínima do elemento que precisa estar visível para contar como "visto". */
export const REVIEW_VISIBILITY_THRESHOLD = 0.5;
/** Tempo mínimo de permanência visível antes de emitir, para ignorar rolagens rápidas. */
export const REVIEW_VISIBILITY_DEBOUNCE_MS = 300;

/**
 * Emite `reviewed` com o ID da pergunta quando o elemento fica visível (>= 50 %) com a aba ativa.
 * Dispara uma única vez por ID e, depois, desconecta o observador. Sem `IntersectionObserver`, não faz nada.
 */
@Directive({
  selector: '[appReviewOnVisible]',
})
export class ReviewOnVisibleDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  /** ID da pergunta observada e emitido em `reviewed`. */
  readonly appReviewOnVisible = input.required<string>();
  /** Habilita ou desabilita a observação de visibilidade. */
  readonly reviewEnabled = input<boolean>(true);
  /** Emite o ID da pergunta depois que ela permaneceu visível pelo tempo mínimo. */
  readonly reviewed = output<string>();

  /** Observador de interseção do elemento hospedeiro. */
  private observer: IntersectionObserver | null = null;
  /** Temporizador do atraso mínimo de visibilidade. */
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Indica se o elemento está atualmente visível o suficiente. */
  private intersecting = false;
  /** Indica se o evento já foi emitido para o ID atual. */
  private fired = false;

  /** Reavalia a visibilidade quando a aba muda de estado. */
  private readonly onVisibilityChange = (): void => this.evaluate();

  /** Registra o ouvinte de visibilidade da aba e reconfigura o observador quando o ID ou a habilitação mudam. */
  constructor() {
    this.document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.teardown();
    });

    effect(() => {
      const itemId = this.appReviewOnVisible();
      const enabled = this.reviewEnabled();
      untracked(() => this.setup(itemId, enabled));
    });
  }

  /** Recria o observador para o ID informado; não observa quando desabilitado, sem ID ou sem `IntersectionObserver`. */
  private setup(itemId: string, enabled: boolean): void {
    this.teardown();
    this.fired = false;
    this.intersecting = false;

    if (!enabled || itemId.trim().length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        this.intersecting =
          !!entry && entry.isIntersecting && entry.intersectionRatio >= REVIEW_VISIBILITY_THRESHOLD;
        this.evaluate();
      },
      { threshold: REVIEW_VISIBILITY_THRESHOLD },
    );
    this.observer.observe(this.host.nativeElement);
  }

  /** Agenda a emissão se o elemento está visível com a aba ativa e ainda não foi emitido. */
  private evaluate(): void {
    this.clearTimer();
    if (this.fired || !this.observer || !this.intersecting) {
      return;
    }
    if (this.document.visibilityState !== 'visible') {
      return;
    }
    this.timer = setTimeout(() => this.fire(), REVIEW_VISIBILITY_DEBOUNCE_MS);
  }

  /** Emite `reviewed` uma única vez e desconecta o observador. */
  private fire(): void {
    this.timer = null;
    if (this.fired || this.document.visibilityState !== 'visible') {
      return;
    }
    this.fired = true;
    const itemId = this.appReviewOnVisible();
    this.teardown();
    this.reviewed.emit(itemId);
  }

  /** Cancela o temporizador pendente. */
  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /** Cancela o temporizador e desconecta o observador. */
  private teardown(): void {
    this.clearTimer();
    this.observer?.disconnect();
    this.observer = null;
  }
}
