import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { ChecklistCardProgress } from '../../../../core/services';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';
import { ReadAloudButtonComponent } from '../../../../shared/components';

/** Cartão selecionável de uma edição; textos já traduzidos, `null` quando o trecho não se aplica. */
export interface ChecklistEditionOption extends ChecklistCardProgress {
  readonly edition: ChecklistVersionType;
  readonly title: string;
  readonly icon: string;
  readonly hint: string | null;
  readonly note: string | null;
}

/**
 * Passo 1 da tela de início: um botão alternável (`aria-pressed`) por edição. Clicar no marcado o desmarca, o que um
 * `radio` não permite.
 */
@Component({
  selector: 'app-checklist-edition-picker',
  imports: [ReadAloudButtonComponent],
  templateUrl: './checklist-edition-picker.component.html',
  styleUrl: './checklist-edition-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistEditionPickerComponent {
  readonly title = input.required<string>();
  readonly options = input.required<readonly ChecklistEditionOption[]>();
  /** Edição marcada; `null` antes da escolha. */
  readonly selected = input.required<ChecklistVersionType | null>();
  /** Edição do cartão clicado; quem recebe decide se marca ou desmarca. */
  readonly editionToggled = output<ChecklistVersionType>();

  /** Texto de leitura em voz alta do passo e de cada cartão. */
  protected readonly speech = computed<string>(() =>
    joinSpeechParts(
      this.title(),
      ...this.options().flatMap((option) => [
        option.title,
        option.hint,
        option.inUseLabel,
        option.progressAria,
        option.note,
      ]),
    ),
  );
}
