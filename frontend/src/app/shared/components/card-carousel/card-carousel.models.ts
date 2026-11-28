/**
 * Item genérico do carrossel. O conteúdo visual é projetado via template;
 * aqui ficam apenas identidade e rótulos de acessibilidade.
 */
export interface CardCarouselItem {
  readonly id: string;
  readonly label: string;
}

/**
 * Textos de navegação/acessibilidade do carrossel.
 * `goToItemLabel` deve conter o placeholder `{title}`.
 */
export interface CardCarouselLabels {
  readonly regionLabel: string;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly goToItemLabel: string;
}

/** Contexto tipado passado ao `ng-template` de cada slide. */
export interface CardCarouselSlideContext<T extends CardCarouselItem = CardCarouselItem> {
  readonly $implicit: T;
  readonly index: number;
  readonly isActive: boolean;
  readonly total: number;
}
