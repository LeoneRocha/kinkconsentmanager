import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LocalizedGlossaryCategory } from '../../../../core/models/glossary.model';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Chips de filtro por categoria do Glossário (componente puro).
 * Exibe contagem de termos por categoria e permite alternar entre "Todas" e uma categoria específica.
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

  protected onSelect(categoryId: string | null): void {
    const next =
      categoryId !== null && categoryId === this.selectedCategoryId() ? null : categoryId;
    this.categorySelect.emit(next);
  }

  protected countFor(categoryId: string): number {
    return this.counts()[categoryId] ?? 0;
  }
}
