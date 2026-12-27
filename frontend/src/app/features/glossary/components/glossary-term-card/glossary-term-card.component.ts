import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LocalizedGlossaryTerm } from '../../../../core/models/glossary.model';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Cartão individual de termo do Glossário (componente puro, sem serviços injetados).
 * Renderiza nome, aliases, descrição em interpolação segura, badge opcional de risco e copiar link.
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
  readonly highlighted = input<boolean>(false);
  readonly copied = input<boolean>(false);

  readonly copyLink = output<string>();

  protected onCopyLink(): void {
    this.copyLink.emit(this.term().slug);
  }
}
