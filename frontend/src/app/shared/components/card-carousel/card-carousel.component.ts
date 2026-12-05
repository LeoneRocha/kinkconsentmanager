import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  input,
  model,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CardCarouselSlideDirective } from './card-carousel-slide.directive';
import {
  CardCarouselItem,
  CardCarouselLabels,
  CardCarouselSlideContext,
} from './card-carousel.models';

/**
 * Carrossel isolado de cards com setas, indicadores, teclado e swipe.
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
  },
})
export class CardCarouselComponent<T extends CardCarouselItem = CardCarouselItem> {
  readonly items = input.required<readonly T[]>();
  readonly labels = input.required<CardCarouselLabels>();
  readonly loop = input(true);
  readonly swipeThresholdPx = input(48);
  /** Visual chrome: card+dots vs plain side arrows only. */
  readonly variant = input<'default' | 'minimal'>('default');

  /** Índice ativo (suporta two-way binding com `[(activeIndex)]`). */
  readonly activeIndex = model(0);

  private readonly slideDirective = contentChild.required(CardCarouselSlideDirective);

  private pointerStartX: number | null = null;

  protected readonly slideTemplate = computed(
    () => this.slideDirective().template as never,
  );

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
      return;
    }
    if (deltaX >= threshold) {
      this.goPrevious();
    }
  }

  protected onPointerCancel(): void {
    this.pointerStartX = null;
  }

  protected indicatorLabel(itemLabel: string): string {
    return this.labels().goToItemLabel.replace('{title}', itemLabel);
  }
}
