import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';
import { ReadAloudButtonComponent } from '../../../../shared/components';

/** Ação que o cartão pode pedir ao painel. */
export type ChecklistEditionAction = 'start' | 'continue' | 'startNew' | 'upgrade';

/** Botão do cartão, já com os textos traduzidos. */
export interface ChecklistEditionCardAction {
  readonly kind: ChecklistEditionAction;
  readonly label: string;
  readonly ariaLabel: string;
  readonly icon: string;
  /** `filled`: preenchido (continuar); `highlight`: contorno de destaque; `plain`: secundário. */
  readonly emphasis: 'filled' | 'highlight' | 'plain';
  readonly disabled: boolean;
}

/** Dados de um cartão de edição do checklist; textos já traduzidos, `null` quando o trecho não se aplica. */
export interface ChecklistEditionCardModel {
  readonly edition: ChecklistVersionType;
  readonly title: string;
  readonly icon: string;
  readonly hint: string | null;
  readonly inUseLabel: string | null;
  readonly progressText: string | null;
  /** Progresso por extenso, para o leitor de tela. */
  readonly progressAria: string | null;
  readonly note: string | null;
  readonly actions: readonly ChecklistEditionCardAction[];
}

/** Cartão de uma edição do checklist no painel: só exibe o modelo recebido e emite a ação pedida. */
@Component({
  selector: 'app-checklist-edition-card',
  imports: [ReadAloudButtonComponent],
  templateUrl: './checklist-edition-card.component.html',
  styleUrl: './checklist-edition-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistEditionCardComponent {
  readonly card = input.required<ChecklistEditionCardModel>();
  readonly actionRequested = output<ChecklistEditionAction>();

  /** ID do título, usado no `aria-labelledby` do cartão (`0` é uma edição válida). */
  protected readonly titleId = computed<string>(
    () => `checklist-edition-title-${this.card().edition}`,
  );

  /** Texto de leitura em voz alta: título, perguntas, uso, progresso e botões. */
  protected readonly speech = computed<string>(() => {
    const card = this.card();
    return joinSpeechParts(
      card.title,
      card.hint,
      card.inUseLabel,
      card.progressAria,
      card.note,
      ...card.actions.map((action) => action.label),
    );
  });
}
