import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { LocalizedGlossaryCategory } from '../../../../core/models/glossary.model';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/** No celular a lista de categorias começa recolhida, para os termos aparecerem logo. */
const SMALL_SCREEN_QUERY = '(max-width: 767.98px)';

/**
 * Chips de filtro por categoria do Glossário (componente puro).
 * Exibe contagem de termos por categoria e permite alternar entre "Todas" e uma categoria específica.
 * A lista pode ser recolhida; o cabeçalho continua mostrando a categoria ativa.
 */
@Component({
  selector: 'app-glossary-category-filter',
  imports: [SchemaTranslatePipe],
  templateUrl: './glossary-category-filter.component.html',
  styleUrl: './glossary-category-filter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlossaryCategoryFilterComponent {
  readonly categories = input.required<readonly LocalizedGlossaryCategory[]>();
  readonly selectedCategoryId = input<string | null>(null);
  readonly counts = input<Readonly<Record<string, number>>>({});
  readonly totalCount = input<number>(0);

  readonly categorySelect = output<string | null>();

  protected readonly expanded = signal(!inject(BreakpointObserver).isMatched(SMALL_SCREEN_QUERY));

  protected readonly selectedCategory = computed(() =>
    this.categories().find((category) => category.categoryId === this.selectedCategoryId()),
  );

  protected onToggle(): void {
    this.expanded.update((expanded) => !expanded);
  }

  protected onSelect(categoryId: string | null): void {
    const next =
      categoryId !== null && categoryId === this.selectedCategoryId() ? null : categoryId;
    this.categorySelect.emit(next);
  }

  protected countFor(categoryId: string): number {
    return this.counts()[categoryId] ?? 0;
  }
}
