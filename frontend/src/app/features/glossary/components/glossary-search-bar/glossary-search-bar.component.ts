import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Barra de busca instantânea do Glossário (componente puro, sem serviços injetados).
 * O texto digitado permanece apenas em memória e nunca é enviado para a URL ou telemetria.
 */
@Component({
  selector: 'app-glossary-search-bar',
  imports: [SchemaTranslatePipe],
  templateUrl: './glossary-search-bar.component.html',
  styleUrl: './glossary-search-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlossarySearchBarComponent {
  readonly query = input<string>('');
  readonly resultCount = input<number>(0);
  readonly totalCount = input<number>(0);

  readonly queryChange = output<string>();
  readonly clear = output<void>();

  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly hasQuery = computed<boolean>(() => this.query().trim().length > 0);
  protected readonly isShowingAll = computed<boolean>(
    () => !this.hasQuery() && this.resultCount() === this.totalCount(),
  );

  /** Move o foco para o campo de busca. */
  focusInput(): void {
    this.searchInput().nativeElement.focus();
  }

  protected onInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.queryChange.emit(target?.value ?? '');
  }

  protected onClear(): void {
    this.clear.emit();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.hasQuery()) {
      event.preventDefault();
      this.clear.emit();
    }
  }
}
