import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistVersionType,
} from '../../../core/models/enums';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRadioModule } from '@angular/material/radio';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  ChoiceOptionDefinition,
  ItemDefinition,
  ItemResponseValue,
  OptOutLabels,
  OTHER_OPTION_VALUE,
  DEFAULT_OTHER_TEXT_MAX_LENGTH,
  resolveChoiceOptionLabel,
  ResolvedRolePairLabels,
  resolveItemScales,
  resolveOptOutChoices,
  resolveOrderedChoiceOptions,
  ScaleId,
  ScaleOption,
} from '../../../core/models';
import { UiFeedbackHostService } from '../../../core/services';
import { OptOutTextDrafts } from '../../../core/utils/opt-out-text-drafts';
import {
  resolvePresentedItemScales,
  resolveScalePresentation,
} from '../../../core/utils/scale-presentation.helper';
import { OptOutChoicesComponent } from '../opt-out-choices';
import { ScaleSelectorComponent } from '../scale-selector';

/** Contador usado para gerar identificadores únicos de DOM por instância do componente. */
let nextQuestionUid = 0;

/** Renderiza uma pergunta do checklist conforme o tipo: matriz de escala, escolha única ou múltipla (com opção "outro") e texto restrito. */
@Component({
  selector: 'app-dynamic-question-item',
  imports: [
    FormsModule,
    MatRadioModule,
    MatCheckboxModule,
    MatTooltipModule,
    OptOutChoicesComponent,
    ScaleSelectorComponent,
  ],
  templateUrl: './dynamic-question-item.component.html',
  styleUrl: './dynamic-question-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DynamicQuestionItemComponent {
  /** Expõe o enum de tipo de pergunta ao template. */
  protected readonly ChecklistQuestionType = ChecklistQuestionType;

  private readonly feedbackHost = inject(UiFeedbackHostService);
  /** Definição da pergunta. */
  readonly item = input.required<ItemDefinition>();
  /** Escalas disponíveis para a pergunta. */
  readonly scales = input.required<readonly ScaleOption[]>();
  /** Edição do catálogo; a Simplificada troca os seis níveis por três botões. */
  readonly versionType = input<ChecklistVersionType>(ChecklistVersionType.Minimal);
  /** Indica se a pergunta usa dois papéis (primário e secundário). */
  readonly isDualRole = input.required<boolean>();
  /** Rótulos dos papéis da pergunta. */
  readonly roleLabels = input.required<ResolvedRolePairLabels>();
  /** Rótulo traduzido da pergunta. */
  readonly itemLabel = input.required<string>();
  /** Texto de ajuda da pergunta; vazio oculta o botão de informação. */
  readonly itemTooltip = input<string>('');
  /** Rótulos traduzidos das escalas. */
  readonly scaleLabels = input.required<Readonly<Record<string, string>>>();
  /** Rótulos traduzidos das opções de escolha. */
  readonly optionLabels = input.required<Readonly<Record<string, string>>>();
  /** Rótulo da opção "outro". */
  readonly otherLabel = input<string>('Outro');
  /** Placeholder do campo de texto da opção "outro". */
  readonly otherPlaceholder = input<string>('Especifique...');
  /** Textos das recusas nas perguntas sem escala; `null` não as oferece (padrões do perfil). */
  readonly optOutLabels = input<OptOutLabels | null>(null);
  /** Rótulo acessível do botão de leitura em voz alta. */
  readonly readAloudLabel = input<string>('Ouvir leitura deste item');
  /** Resposta atual da pergunta. */
  readonly answer = input<ItemResponseValue | undefined>(undefined);
  /** Texto curto da marca "pré-preenchida do perfil". */
  readonly prefilledLabel = input<string>('');
  /** Texto acessível (aria-label/title) da marca; cai no `prefilledLabel` quando vazio. */
  readonly prefilledAriaLabel = input<string>('');

  /** Emite o patch parcial da resposta quando o usuário a altera. */
  readonly answerChange = output<Partial<ItemResponseValue>>();
  /** Emite quando o usuário pede a leitura em voz alta da pergunta. */
  readonly readAloud = output<void>();

  /** Identificador numérico único desta instância, usado nos `id` do DOM. */
  private readonly uid = ++nextQuestionUid;
  /** Valor reservado da opção "outro". */
  protected readonly otherOptionValue = OTHER_OPTION_VALUE;
  /** Textos apagados por uma recusa, guardados só enquanto o componente existe. */
  private readonly drafts = new OptOutTextDrafts();

  /** Indica se a resposta é pré-preenchida do perfil e a marca deve ser exibida. */
  protected readonly isPrefilled = computed(
    () =>
      this.answer()?.reviewStatus === ChecklistReviewStatusType.Prefilled &&
      this.prefilledLabel().trim().length > 0,
  );
  /** Texto acessível da marca de pré-preenchida, com fallback para o texto curto. */
  protected readonly effectivePrefilledAria = computed(() => {
    const aria = this.prefilledAriaLabel().trim();
    return aria.length > 0 ? aria : this.prefilledLabel();
  });
  /** Identificador do rótulo da pergunta, usado em `aria-labelledby`. */
  protected readonly questionLabelId = computed(() => `q-label-${this.uid}-${this.item().id}`);
  /** Nome do grupo de opções de escolha única. */
  protected readonly radioGroupName = computed(() => `q-radio-${this.uid}-${this.item().id}`);
  /** Indica se há texto de ajuda. */
  protected readonly hasTooltip = computed(() => this.itemTooltip().trim().length > 0);
  /** Rótulo acessível da leitura em voz alta, acrescido do rótulo da pergunta. */
  protected readonly effectiveReadAloudLabel = computed(() => {
    const label = this.readAloudLabel().trim();
    const fallback = label.length > 0 ? label : 'Ouvir leitura deste item';
    return `${fallback}: ${this.itemLabel()}`;
  });
  /** Limite de caracteres do texto restrito. */
  protected readonly maxTextLength = computed(() => this.item().maxLength ?? 300);
  /** Limite de caracteres do texto da opção "outro". */
  protected readonly otherMaxLength = computed(
    () => this.item().maxLength ?? DEFAULT_OTHER_TEXT_MAX_LENGTH,
  );
  /** Quantidade de caracteres já digitados no texto restrito. */
  protected readonly customTextLength = computed(() => (this.answer()?.customText ?? '').length);
  /** As recusas oferecidas; vazio quando a tela não as oferece. */
  protected readonly optOutChoices = computed(() => {
    const labels = this.optOutLabels();
    return labels ? resolveOptOutChoices(labels) : [];
  });
  /** Indica se a resposta é uma recusa. O 0 é válido. */
  protected readonly isOptedOut = computed(() => this.answer()?.optOut !== undefined);
  /** Identificadores do título e da dica do bloco de recusas na escolha única. */
  protected readonly optOutTitleId = computed(() => `q-optout-title-${this.uid}-${this.item().id}`);
  protected readonly optOutHintId = computed(() => `q-optout-hint-${this.uid}-${this.item().id}`);
  /** Opção selecionada na escolha única (a recusa usa o valor de interface), ou `null`. */
  protected readonly selectedSingleOption = computed<string | null>(() => {
    const optOut = this.answer()?.optOut;
    if (optOut !== undefined) {
      return this.optOutChoices().find((choice) => choice.value === optOut)?.uiValue ?? null;
    }
    return this.answer()?.selectedOption ?? null;
  });
  /** Indica se "outro" está selecionado na escolha única. */
  protected readonly isOtherSingleSelected = computed(
    () => this.answer()?.selectedOption === OTHER_OPTION_VALUE,
  );
  /** Indica se "outro" está marcado na escolha múltipla. */
  protected readonly isOtherMultipleSelected = computed(() =>
    (this.answer()?.selectedOptions ?? []).includes(OTHER_OPTION_VALUE),
  );

  /** Botões e Pular da edição atual. */
  protected readonly presentation = computed(() =>
    resolveScalePresentation({
      schemaVersion: '',
      versionType: this.versionType(),
      scales: this.scales(),
      groups: [],
    }),
  );
  /** Escalas aplicáveis à pergunta, já recortadas aos botões da edição. */
  protected readonly effectiveScales = computed<readonly ScaleOption[]>(() =>
    resolvePresentedItemScales(this.presentation(), resolveItemScales(this.scales(), this.item())),
  );
  /** Opções de escolha na ordem de exibição. */
  protected readonly orderedOptions = computed<readonly ChoiceOptionDefinition[]>(() =>
    resolveOrderedChoiceOptions(this.item().options),
  );

  /** Três opções sem "outro": em tela larga ficam lado a lado numa linha. */
  protected readonly isTrio = computed(
    () => this.orderedOptions().length === 3 && !this.item().allowOtherOption,
  );

  /** Gera o `id` do campo de uma opção. */
  protected optionInputId(optionId: string): string {
    return `q-opt-${this.uid}-${this.item().id}-${optionId}`;
  }

  /** Resolve o rótulo traduzido da opção. */
  protected getOptionLabel(option: ChoiceOptionDefinition): string {
    return resolveChoiceOptionLabel(option, this.optionLabels());
  }

  /** Indica se a opção está marcada na escolha múltipla. */
  protected isMultipleOptionSelected(optionValue: string): boolean {
    return (this.answer()?.selectedOptions ?? []).includes(optionValue);
  }

  /** Emite a escala escolhida para o papel primário. */
  protected onPrimaryScaleChange(primaryScale: ScaleId | undefined): void {
    this.answerChange.emit({ primaryScale });
  }

  /** Emite a escala escolhida para o papel secundário. */
  protected onSecondaryScaleChange(secondaryScale: ScaleId | undefined): void {
    this.answerChange.emit({ secondaryScale });
  }

  /** Emite a opção única escolhida, mantendo o texto de "outro" coerente. */
  protected onSingleOptionSelect(selectedOption: string): void {
    const optOutChoice = this.optOutChoices().find((choice) => choice.uiValue === selectedOption);
    if (optOutChoice) {
      this.onOptOutChange(optOutChoice.value);
      return;
    }
    if (this.item().allowOtherOption) {
      this.answerChange.emit({
        selectedOption,
        otherText: selectedOption === OTHER_OPTION_VALUE ? this.resumedOtherText() : undefined,
      });
      return;
    }
    this.answerChange.emit({ selectedOption });
  }

  /**
   * Clicar na opção já marcada desmarca, como na escala. Só o clique que chega ao `input` conta (o clique no rótulo
   * gera um segundo, no `input`); quando a opção ainda não é a resposta, quem marca é o evento `change` do grupo.
   */
  protected onSingleOptionClick(event: Event, value: string): void {
    if (event.target instanceof HTMLInputElement && this.selectedSingleOption() === value) {
      this.clearSingleOption();
    }
  }

  /** Espaço na opção marcada desmarca; o navegador não gera clique para um radio já marcado. */
  protected onSingleOptionSpace(event: Event, value: string): void {
    if (this.selectedSingleOption() === value) {
      event.preventDefault();
      this.clearSingleOption();
    }
  }

  /** Emite a remoção da escolha única, com o UID e o texto de "outro". */
  private clearSingleOption(): void {
    this.answerChange.emit({
      selectedOption: undefined,
      selectedOptionUid: undefined,
      ...(this.item().allowOtherOption ? { otherText: undefined } : {}),
    });
  }

  /** Marca ou desmarca a recusa. */
  protected onOptOutChange(optOut: ChecklistOptOutType | undefined): void {
    this.answerChange.emit(this.drafts.toggle(this.item(), this.answer(), optOut));
  }

  /** Texto de "outro" atual ou o guardado antes de uma recusa. */
  private resumedOtherText(): string {
    return this.drafts.resumeOtherText(this.item().id, this.answer());
  }

  /** Emite o texto de "outro" e seleciona essa opção. */
  protected onSingleOtherTextChange(otherText: string): void {
    this.answerChange.emit({
      selectedOption: OTHER_OPTION_VALUE,
      otherText,
    });
  }

  /** Emite a nova lista de opções marcadas, mantendo o texto de "outro" coerente. */
  protected onMultipleOptionToggle(optionId: string, checked: boolean): void {
    const current = this.answer()?.selectedOptions ?? [];
    let nextSelectedOptions: readonly string[];
    if (!checked) {
      nextSelectedOptions = current.filter((id) => id !== optionId);
    } else if (current.includes(optionId)) {
      nextSelectedOptions = [...current];
    } else {
      nextSelectedOptions = [...current, optionId];
    }

    if (this.item().allowOtherOption) {
      const hasOther = nextSelectedOptions.includes(OTHER_OPTION_VALUE);
      this.answerChange.emit({
        selectedOptions: nextSelectedOptions,
        otherText: hasOther ? this.resumedOtherText() : undefined,
      });
      return;
    }

    this.answerChange.emit({
      selectedOptions: nextSelectedOptions,
    });
  }

  /** Emite o texto de "outro" e garante que a opção esteja marcada. */
  protected onMultipleOtherTextChange(otherText: string): void {
    const current = this.answer()?.selectedOptions ?? [];
    const selectedOptions = current.includes(OTHER_OPTION_VALUE)
      ? [...current]
      : [...current, OTHER_OPTION_VALUE];
    this.answerChange.emit({
      selectedOptions,
      otherText,
    });
  }

  /** Abre um modal com o texto de ajuda da pergunta, se houver. */
  protected openInfoPopup(): void {
    const description = this.itemTooltip().trim();
    if (description.length === 0) {
      return;
    }
    this.feedbackHost.modalAlert({
      title: this.itemLabel(),
      message: description,
      icon: 'fa-solid fa-circle-info',
    });
  }

  /** Emite o texto restrito, limitado ao tamanho máximo. */
  protected onCustomTextChange(customText: string): void {
    const maxLen = this.maxTextLength();
    const bounded = customText.length > maxLen ? customText.slice(0, maxLen) : customText;
    this.answerChange.emit({ customText: bounded });
  }
}
