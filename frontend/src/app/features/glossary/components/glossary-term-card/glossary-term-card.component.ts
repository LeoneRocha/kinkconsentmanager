import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LocalizedGlossaryTerm } from '../../../../core/models/glossary.model';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Cartão individual de termo do Glossário (componente puro, sem serviços injetados).
 * Renderiza nome, categoria, badge opcional de risco, descrição em interpolação segura e aliases.
 */
@Component({
  selector: 'app-glossary-term-card',
  imports: [SchemaTranslatePipe],
  templateUrl: './glossary-term-card.component.html',
  styleUrl: './glossary-term-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlossaryTermCardComponent {
  readonly term = input.required<LocalizedGlossaryTerm>();
  readonly categoryName = input<string>('');
  readonly highlighted = input<boolean>(false);
  readonly copied = input<boolean>(false);

  readonly categoryClick = output<string>();
  readonly copyLink = output<string>();

  protected onCategoryClick(): void {
    this.categoryClick.emit(this.term().categoryId);
  }

  protected onCopyLink(): void {
    this.copyLink.emit(this.term().slug);
  }
}
