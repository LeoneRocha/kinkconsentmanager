import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  DestroyRef,
  effect,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CardCarouselSlideDirective } from './card-carousel-slide.directive';
import {
  CardCarouselItem,
  CardCarouselLabels,
  CardCarouselSlideContext,
} from './card-carousel.models';

/**
 * Carrossel isolado de cards com setas, indicadores, teclado, swipe e autoplay opcional.
 * O conteúdo de cada slide é projetado via `ng-template[cardCarouselSlide]`.
 *
 * - `default`: chrome de card + indicadores numerados (checklist, etc.)
 * - `minimal`: sem borda/fundo; só setas laterais discretas (landing)
 */
@Component({
  selector: 'app-card-carousel',
  imports: [NgTemplateOutlet],
  templateUrl: './card-carousel.component.html',
  styleUrl: './card-carousel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-autoplay]': 'autoplay() ? "true" : "false"',
    '[style.--carousel-transition-ms]': 'transitionMs() + "ms"',
    '(mouseenter)': 'pauseAutoplay()',
    '(mouseleave)': 'resumeAutoplay()',
    '(focusin)': 'pauseAutoplay()',
    '(focusout)': 'resumeAutoplay()',
  },
})
export class CardCarouselComponent<T extends CardCarouselItem = CardCarouselItem> {
  private readonly destroyRef = inject(DestroyRef);

  readonly items = input.required<readonly T[]>();
  readonly labels = input.required<CardCarouselLabels>();
  readonly loop = input(true);
  readonly swipeThresholdPx = input(48);
  /** Visual chrome: card+dots vs plain side arrows only. */
  readonly variant = input<'default' | 'minimal'>('default');
  /** When true, advances slides on an interval (paused on hover/focus/drag). */
  readonly autoplay = input(false);
  /** Dwell time per slide before advancing. */
  readonly autoplayIntervalMs = input(30_000);
  /** Slide transform duration (soft ease); override via environment on landing. */
  readonly transitionMs = input(1_400);

  /** Índice ativo (suporta two-way binding com `[(activeIndex)]`). */
  readonly activeIndex = model(0);

  private readonly slideDirective = contentChild.required(CardCarouselSlideDirective);
  private readonly userPaused = signal(false);

  private pointerStartX: number | null = null;

  constructor() {
    effect((onCleanup) => {
      const enabled = this.autoplay();
      const intervalMs = this.autoplayIntervalMs();
      const count = this.items().length;
      const paused = this.userPaused();
      // Re-arm timer after every index change (manual or auto).
      this.activeIndex();

      if (!enabled || paused || count < 2 || this.prefersReducedMotion()) {
        return;
      }

      const id = window.setInterval(
        () => {
          this.goNext();
        },
        Math.max(2200, intervalMs),
      );

      onCleanup(() => window.clearInterval(id));
    });

    this.destroyRef.onDestroy(() => {
      this.userPaused.set(true);
    });
  }

  protected readonly slideTemplate = computed(() => this.slideDirective().template as never);

  protected readonly trackTransform = computed(
    () => `translate3d(-${this.activeIndex() * 100}%, 0, 0)`,
  );

  protected slideContext(item: T, index: number): CardCarouselSlideContext<T> {
    return {
      $implicit: item,
      index,
      isActive: index === this.activeIndex(),
      total: this.items().length,
    };
  }

  protected goToIndex(index: number): void {
    const total = this.items().length;
    if (total === 0) {
      return;
    }

    const next = this.loop()
      ? ((index % total) + total) % total
      : Math.min(Math.max(index, 0), total - 1);

    if (next === this.activeIndex()) {
      return;
    }
    this.activeIndex.set(next);
  }

  protected goPrevious(): void {
    this.goToIndex(this.activeIndex() - 1);
  }

  protected goNext(): void {
    this.goToIndex(this.activeIndex() + 1);
  }

  protected pauseAutoplay(): void {
    if (!this.autoplay()) {
      return;
    }
    this.userPaused.set(true);
  }

  protected resumeAutoplay(): void {
    if (!this.autoplay()) {
      return;
    }
    this.userPaused.set(false);
  }

  protected onCarouselKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.goPrevious();
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.goNext();
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    this.pointerStartX = event.clientX;
    this.pauseAutoplay();
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.pointerStartX === null) {
      return;
    }
    const deltaX = event.clientX - this.pointerStartX;
    this.pointerStartX = null;
    const threshold = this.swipeThresholdPx();
    if (deltaX <= -threshold) {
      this.goNext();
    } else if (deltaX >= threshold) {
      this.goPrevious();
    }
    this.resumeAutoplay();
  }

  protected onPointerCancel(): void {
    this.pointerStartX = null;
    this.resumeAutoplay();
  }

  protected indicatorLabel(itemLabel: string): string {
    return this.labels().goToItemLabel.replace('{title}', itemLabel);
  }

  private prefersReducedMotion(): boolean {
    if (typeof matchMedia !== 'function') {
      return false;
    }
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
}
