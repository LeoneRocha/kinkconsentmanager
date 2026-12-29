import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import {
  SharedScaleFilterChip,
  SharedScaleFilterId,
} from '../../pages/shared-checklist-page/filters';

/** Componente de apresentação dos filtros de escala e busca na página de checklist compartilhado. */
@Component({
  selector: 'app-shared-checklist-filters',
  imports: [SchemaTranslatePipe],
  templateUrl: './shared-checklist-filters.component.html',
  styleUrl: './shared-checklist-filters.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SharedChecklistFiltersComponent {
  /** Título do painel, que recebe o foco após a limpeza de todos os filtros. */
  private readonly panelTitle = viewChild.required<ElementRef<HTMLElement>>('panelTitle');
  /** Campo de busca, que recebe o foco após a limpeza do termo. */
  private readonly searchField = viewChild.required<ElementRef<HTMLInputElement>>('searchField');

  /** Lista de chips de escala (incluindo "Não respondido") com suas contagens. */
  readonly chips = input.required<readonly SharedScaleFilterChip[]>();
  /** Valor atual do campo de busca. */
  readonly searchValue = input<string>('');
  /** Texto localizado do contador de itens exibidos. */
  readonly showingCountText = input.required<string>();
  /** Indica se há algum filtro (escala ou busca) ativo. */
  readonly isFiltered = input<boolean>(false);
  /** Indica se o atalho "Só limites rígidos" (ou "Só Não" na Simplificada) está ativo. */
  readonly onlyHardLimitsActive = input<boolean>(false);
  /** Chave i18n do atalho de limite rígido; a Simplificada usa `sharedFiltersOnlyNo`. */
  readonly shortcutLabelKey = input<string>('sharedFiltersOnlyHardLimits');
  /** Quantidade de itens com limite rígido considerando a busca atual. */
  readonly hardLimitsCount = input<number>(0);

  /** Emite o identificador da escala clicada. */
  readonly scaleToggle = output<SharedScaleFilterId>();
  /** Emite quando o atalho "Só limites rígidos" é acionado. */
  readonly onlyHardLimitsToggle = output<void>();
  /** Emite o novo texto digitado no campo de busca. */
  readonly searchChange = output<string>();
  /** Emite quando o botão de limpar busca é acionado. */
  readonly clearSearch = output<void>();
  /** Emite quando o botão de limpar todos os filtros é acionado. */
  readonly clearAll = output<void>();

  /** Leva o foco ao título do painel, sem abrir o teclado virtual em telas de toque. */
  focusTitle(): void {
    this.panelTitle().nativeElement.focus();
  }

  /** Solicita a limpeza de todos os filtros e preserva o foco, já que o botão é desabilitado. */
  protected onClearAllClick(): void {
    this.clearAll.emit();
    this.focusTitle();
  }

  /** Propaga o texto digitado no campo de busca. */
  protected onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.searchChange.emit(target?.value ?? '');
  }

  /** Solicita a limpeza da busca e devolve o foco ao campo, já que o botão deixa de existir. */
  protected onClearSearchClick(): void {
    this.clearSearch.emit();
    this.searchField().nativeElement.focus();
  }
}
