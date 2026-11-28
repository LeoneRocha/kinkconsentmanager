import { Directive, inject, TemplateRef } from '@angular/core';
import { CardCarouselItem, CardCarouselSlideContext } from './card-carousel.models';

/**
 * Marca o `ng-template` que renderiza o conteúdo de cada slide do carrossel.
 *
 * @example
 * ```html
 * <ng-template cardCarouselSlide let-item let-index="index" let-isActive="isActive">
 *   ...
 * </ng-template>
 * ```
 */
@Directive({
  selector: 'ng-template[cardCarouselSlide]',
})
export class CardCarouselSlideDirective<T extends CardCarouselItem = CardCarouselItem> {
  readonly template = inject<TemplateRef<CardCarouselSlideContext<T>>>(TemplateRef);
}
