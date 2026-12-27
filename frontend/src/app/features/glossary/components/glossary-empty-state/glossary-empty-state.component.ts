import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Estado vazio do Glossário quando nenhum termo corresponde aos filtros ativos.
 */
@Component({
  selector: 'app-glossary-empty-state',
  imports: [SchemaTranslatePipe],
  templateUrl: './glossary-empty-state.component.html',
  styleUrl: './glossary-empty-state.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlossaryEmptyStateComponent {
  readonly hasActiveFilters = input<boolean>(false);
  readonly query = input<string>('');

  readonly resetFilters = output<void>();

  protected onReset(): void {
    this.resetFilters.emit();
  }
}
