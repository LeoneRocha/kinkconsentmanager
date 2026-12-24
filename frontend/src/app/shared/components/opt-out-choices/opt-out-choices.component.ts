import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { OptOutLabels, resolveOptOutChoices } from '../../../core/models';
import { ChecklistOptOutType } from '../../../core/models/enums';

/** Contador usado para gerar identificadores únicos de DOM por instância do componente. */
let nextOptOutUid = 0;

/**
 * Bloco "Outras respostas" das perguntas de múltipla escolha e de texto: duas caixas exclusivas ("Não se aplica" e
 * "Prefiro não responder"). Marcar uma desmarca a outra; desmarcar emite `undefined`.
 */
@Component({
  selector: 'app-opt-out-choices',
  imports: [MatCheckboxModule],
  templateUrl: './opt-out-choices.component.html',
  styleUrl: './opt-out-choices.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OptOutChoicesComponent {
  /** Textos do bloco e das opções. */
  readonly labels = input.required<OptOutLabels>();
  /** Recusa marcada; `undefined` quando nenhuma. O 0 é válido. */
  readonly selected = input<ChecklistOptOutType | undefined>(undefined);

  /** Emite a recusa escolhida ou `undefined` ao desmarcar. */
  readonly selectedChange = output<ChecklistOptOutType | undefined>();

  private readonly uid = ++nextOptOutUid;
  protected readonly titleId = `opt-out-title-${this.uid}`;
  protected readonly hintId = `opt-out-hint-${this.uid}`;
  /** As duas recusas, na ordem de exibição. */
  protected readonly choices = computed(() => resolveOptOutChoices(this.labels()));

  /** Emite a escolha conforme o novo estado da caixa. */
  protected onToggle(value: ChecklistOptOutType, checked: boolean): void {
    this.selectedChange.emit(checked ? value : undefined);
  }
}
