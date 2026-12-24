import { A11yModule } from '@angular/cdk/a11y';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CompletionBannerComponent, OptOutChoicesComponent } from '../../../../shared/components';
import { ReviewOnVisibleDirective } from '../../../../shared/directives';
import {
  getScaleAnswerValue,
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  optOutUiValue,
  OTHER_OPTION_VALUE,
  DEFAULT_OTHER_TEXT_MAX_LENGTH,
  resolveChoiceOptionLabel,
  ResolvedPreviewTexts,
  resolveItemScales,
  resolveOptOutChoices,
  resolveOrderedChoiceOptions,
  resolveScaleLabel,
  ScaleId,
  ScaleOption,
} from '../../../../core/models';
import {
  getGroupTitle,
  getItemAnswer,
  getItemLabel,
  getItemRoleLabels,
  getItemTooltip,
  isDualRoleScaleItem,
  isQuestionAnswered,
} from '../../utils/checklist-view.helpers';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  scaleLevelToLegacyKey,
} from '../../../../core/models/enums';
import { OptOutTextDrafts } from '../../../../core/utils/opt-out-text-drafts';

/** Rótulos textuais do assistente de preenchimento rápido. */
export interface QuickFillLabels {
  readonly title: string;
  readonly prev: string;
  readonly next: string;
  readonly clearKey: string;
  readonly shortcutHint: string;
  /** Dica da escolha única; `{count}` é a quantidade de atalhos numéricos. */
  readonly choiceHint?: string;
  /** Dica da escolha múltipla; `{count}` é a quantidade de atalhos numéricos. */
  readonly multipleHint?: string;
  /** Dica do texto livre, em que os atalhos numéricos não valem. */
  readonly textHint?: string;
  readonly empty: string;
  readonly close: string;
  readonly prefilledBadge?: string;
  readonly prefilledBadgeAria?: string;
  readonly nextBlocked?: string;
  readonly incompleteAlert?: string;
}

/** Rótulos padrão do preenchimento rápido, usados quando nenhum conjunto traduzido é informado. */
export const DEFAULT_QUICK_FILL_LABELS: QuickFillLabels = {
  title: 'Preenchimento Rápido',
  prev: 'Anterior',
  next: 'Próximo',
  clearKey: 'Limpar (0)',
  shortcutHint:
    'Atalhos: teclas numéricas escolhem a resposta (repetir o número desmarca), 0 limpa a marcação e ↑/↓ navegam entre itens.',
  choiceHint:
    'Atalhos: teclas 1–{count} escolhem uma opção (repetir o número desmarca), 0 limpa a marcação e ↑/↓ navegam entre itens. Com o foco numa opção, as setas mudam de opção e Espaço marca ou desmarca.',
  multipleHint:
    'Atalhos: teclas 1–{count} marcam ou desmarcam opções, 0 limpa a marcação e ↑/↓ navegam entre itens.',
  textHint: 'Atalhos: fora do campo de texto, ↑/↓ navegam entre itens.',
  empty: 'Não há itens disponíveis para preenchimento rápido.',
  close: 'Fechar',
  nextBlocked: 'Responda esta pergunta para continuar.',
  incompleteAlert: 'Responda esta pergunta antes de avançar.',
};

/** Opção de escolha apresentada no passo atual, inclusive a opção "outro". */
export interface QuickFillChoiceOption {
  readonly id: string;
  readonly value: string;
  readonly label: string;
  readonly isOther: boolean;
  /** Presente só nas recusas ("Não se aplica" = 0 é válido). */
  readonly optOut?: ChecklistOptOutType;
}

/** Passo sequencial do preenchimento rápido; matrizes de escala geram um passo por papel. */
export interface QuickFillStep {
  readonly stepIndex: number;
  readonly key: string;
  readonly groupId: string;
  readonly groupTitle: string;
  readonly item: ItemDefinition;
  readonly itemId: string;
  readonly itemLabel: string;
  readonly itemTooltip: string;
  readonly itemType: ChecklistQuestionType;
  readonly roleField?: 'primaryScale' | 'secondaryScale';
  readonly roleLabel?: string;
}

/** Contador usado para gerar identificadores únicos de DOM por instância do componente. */
let nextQuickFillUid = 0;

/** Converte uma tecla numérica (1 a 9, linha superior ou teclado numérico) no índice zero-based da opção; `null` se não for atalho. */
function parseShortcutIndex(event: KeyboardEvent): number | null {
  if (event.key >= '1' && event.key <= '9') {
    return Number(event.key) - 1;
  }
  if (event.code.startsWith('Digit') || event.code.startsWith('Numpad')) {
    const suffix = event.code.slice(-1);
    if (suffix >= '1' && suffix <= '9') {
      return Number(suffix) - 1;
    }
  }
  return null;
}

/** Índice da opção que a tecla de navegação do grupo de rádio focaliza, com volta nas pontas; `null` para outras. */
function resolveRadioIndex(key: string, index: number, total: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % total;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + total) % total;
    case 'Home':
      return 0;
    case 'End':
      return total - 1;
    default:
      return null;
  }
}

/** Indica se a tecla pressionada é o atalho de limpar a marcação (`0`). */
function isClearShortcut(event: KeyboardEvent): boolean {
  return event.key === '0' || event.code === 'Digit0' || event.code === 'Numpad0';
}

/** Indica se o alvo do evento é um campo de entrada, onde os atalhos devem ser ignorados (a caixa de marcar não digita). */
function isInteractiveInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target instanceof HTMLInputElement && target.type === 'checkbox') {
    return false;
  }
  const tagName = target.tagName.toUpperCase();
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT';
}

/** Visualização/diálogo minimalista, guiada por teclado, que percorre sequencialmente todos os itens do checklist. */
@Component({
  selector: 'app-quick-fill-wizard-modal',
  imports: [
    A11yModule,
    NgTemplateOutlet,
    MatButtonModule,
    MatTooltipModule,
    CompletionBannerComponent,
    OptOutChoicesComponent,
    ReviewOnVisibleDirective,
  ],
  templateUrl: './quick-fill-wizard-modal.component.html',
  styleUrl: './quick-fill-wizard-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickFillWizardModalComponent {
  /** Expõe o enum de tipo de pergunta ao template. */
  protected readonly ChecklistQuestionType = ChecklistQuestionType;

  /** Define se o assistente está aberto. */
  readonly visible = input.required<boolean>();
  /** Renderiza o assistente embutido na página, sem diálogo e sem fechar por Escape ou clique no fundo. */
  readonly inline = input<boolean>(false);
  /** Categorias (grupos) exibidas. */
  readonly groups = input.required<readonly GroupDefinition[]>();
  /** Opções de escala disponíveis para as respostas. */
  readonly scales = input.required<readonly ScaleOption[]>();
  /** Respostas atuais indexadas pelo identificador do item. */
  readonly answers = input.required<Readonly<Record<string, ItemResponseValue>>>();
  /** Textos resolvidos (já traduzidos) usados nos títulos, descrições e rótulos. */
  readonly texts = input.required<ResolvedPreviewTexts>();
  /** Rótulos textuais do assistente. */
  readonly labels = input<QuickFillLabels>(DEFAULT_QUICK_FILL_LABELS);
  /** Placeholder do campo de texto livre ("outro"). */
  readonly otherPlaceholder = input<string>('Descreva brevemente sua preferência...');
  /** Rótulo acessível do botão de leitura em voz alta. */
  readonly readAloudLabel = input<string>('Ouvir leitura deste item');
  /** Rótulo do botão de finalização. */
  readonly finishLabel = input<string>('Finalizar e Exportar');
  /** Rótulo da ação de revisar respostas no banner de conclusão. */
  readonly reviewLabel = input<string>('Revisar respostas');
  /** Título do banner de conclusão. */
  readonly completionTitle = input<string>('Checklist concluído!');
  /** Mensagem do banner de conclusão. */
  readonly completionMessage = input<string>(
    'Todas as questões visíveis foram respondidas. Você já pode revisar suas escolhas ou exportar seu resultado.',
  );
  /** Rótulo da ação de exportar no banner de conclusão. */
  readonly exportLabel = input<string>('Exportar');
  /** Indica explicitamente se o checklist está completo; `undefined` deixa o cálculo a cargo do componente. */
  readonly isComplete = input<boolean | undefined>(undefined);

  /** Emite o novo estado de visibilidade (`false` ao fechar). */
  readonly visibleChange = output<boolean>();
  /** Emite o patch de resposta de um item alterado. */
  readonly answerChange = output<{ itemId: string; patch: Partial<ItemResponseValue> }>();
  /** Emite o texto do passo atual para leitura em voz alta. */
  readonly readAloud = output<string>();
  /** Emite os IDs dos itens pré-preenchidos marcados como revisados. */
  readonly itemsReviewed = output<readonly string[]>();
  /** Emite quando o usuário pede para revisar as respostas. */
  readonly reviewChecklist = output<void>();
  /** Emite quando o usuário finaliza o checklist. */
  readonly finishChecklist = output<void>();
  /** Emite se a tela de conclusão está visível. */
  readonly completionScreenChange = output<boolean>();

  /** Valor reservado da opção "outro". */
  protected readonly otherOptionValue = OTHER_OPTION_VALUE;
  /** Textos apagados por uma recusa, guardados só enquanto o componente existe. */
  private readonly drafts = new OptOutTextDrafts();
  /** Identificador numérico único desta instância, usado nos `id` do DOM. */
  private readonly uid = ++nextQuickFillUid;
  /** Índice bruto do passo atual; pode igualar o total de passos para indicar a tela de conclusão. */
  private readonly currentIndex = signal(0);
  /** Visibilidade anterior, para detectar a abertura do assistente. */
  private wasVisible = false;
  /** Indica se o usuário já interagiu desde a abertura, o que desativa o retorno automático ao primeiro passo pendente. */
  private hasUserInteracted = false;
  /** Passos da última avaliação, para reconhecer a pergunta atual quando a sequência mudar. */
  private previousSteps: readonly QuickFillStep[] = [];
  /** Estado anterior de "checklist concluído", para detectar quando uma resposta é limpa. */
  private wasReadyToFinish = false;

  /** Escalas aplicáveis ao item do passo atual, na ordem de exibição. */
  protected readonly orderedScales = computed<readonly ScaleOption[]>(() =>
    resolveItemScales(this.scales(), this.currentStep()?.item),
  );

  /** Sequência de passos derivada dos grupos e itens (matrizes de papéis duplos geram dois passos). */
  protected readonly steps = computed<readonly QuickFillStep[]>(() => {
    const texts = this.texts();
    const result: QuickFillStep[] = [];
    let index = 0;

    for (const group of this.groups()) {
      const groupTitle = getGroupTitle(group, texts);

      for (const item of group.items) {
        const itemLabel = getItemLabel(item, texts);
        const itemTooltip = getItemTooltip(item, texts);

        if (item.type === ChecklistQuestionType.ScaleMatrix) {
          const roleLabels = getItemRoleLabels(group, item, texts);
          const dualRole = isDualRoleScaleItem(group, item);

          result.push({
            stepIndex: index++,
            key: `${item.id}:primary`,
            groupId: group.id,
            groupTitle,
            item,
            itemId: item.id,
            itemLabel,
            itemTooltip,
            itemType: item.type,
            roleField: 'primaryScale',
            roleLabel: roleLabels.primary,
          });

          if (dualRole) {
            result.push({
              stepIndex: index++,
              key: `${item.id}:secondary`,
              groupId: group.id,
              groupTitle,
              item,
              itemId: item.id,
              itemLabel,
              itemTooltip,
              itemType: item.type,
              roleField: 'secondaryScale',
              roleLabel: roleLabels.secondary ?? roleLabels.primary,
            });
          }
          continue;
        }

        result.push({
          stepIndex: index++,
          key: item.id,
          groupId: group.id,
          groupTitle,
          item,
          itemId: item.id,
          itemLabel,
          itemTooltip,
          itemType: item.type,
        });
      }
    }

    return result;
  });

  /** Indica se o índice atual ultrapassou o último passo e a tela de conclusão está visível. */
  protected readonly isShowingCompletionScreen = computed<boolean>(
    () => this.steps().length > 0 && this.currentIndex() >= this.steps().length,
  );

  /** Índice do passo atual limitado ao intervalo válido. */
  protected readonly safeIndex = computed<number>(() => {
    const total = this.steps().length;
    if (total === 0) {
      return 0;
    }
    return Math.min(Math.max(0, this.currentIndex()), total - 1);
  });

  /** Passo atual, ou `null` sem passos ou na tela de conclusão. */
  protected readonly currentStep = computed<QuickFillStep | null>(() => {
    const steps = this.steps();
    if (steps.length === 0 || this.isShowingCompletionScreen()) {
      return null;
    }
    return steps[this.safeIndex()] ?? null;
  });

  /** Resposta do item do passo atual. */
  protected readonly currentAnswer = computed<ItemResponseValue | undefined>(() => {
    const step = this.currentStep();
    if (!step) {
      return undefined;
    }
    return getItemAnswer(this.answers(), step.itemId);
  });

  /** Escala selecionada no passo atual (apenas matrizes de escala). */
  protected readonly currentScaleId = computed<ScaleId | undefined>(() => {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.ScaleMatrix || !step.roleField) {
      return undefined;
    }
    return this.getStepScaleId(step);
  });

  /** Opções de escolha do passo atual, acrescidas de "outro" quando permitido. */
  protected readonly currentChoiceOptions = computed<readonly QuickFillChoiceOption[]>(() => {
    const step = this.currentStep();
    if (
      step?.itemType !== ChecklistQuestionType.SingleChoice &&
      step?.itemType !== ChecklistQuestionType.MultipleChoice
    ) {
      return [];
    }
    const texts = this.texts();
    const list: QuickFillChoiceOption[] = resolveOrderedChoiceOptions(step.item.options).map(
      (opt) => ({
        id: opt.id,
        value: opt.value,
        label: resolveChoiceOptionLabel(opt, texts.options),
        isOther: false,
      }),
    );
    if (step.item.allowOtherOption) {
      list.push({
        id: OTHER_OPTION_VALUE,
        value: OTHER_OPTION_VALUE,
        label: texts.otherLabel,
        isOther: true,
      });
    }
    // As recusas ficam no fim, com a numeração seguindo.
    for (const choice of resolveOptOutChoices(texts.optOutLabels)) {
      list.push({
        id: choice.uiValue,
        value: choice.uiValue,
        label: choice.label,
        isOther: false,
        optOut: choice.value,
      });
    }
    return list;
  });

  /** Opções do catálogo (e "outro"), sem as recusas. */
  protected readonly regularChoiceOptions = computed(() =>
    this.currentChoiceOptions().filter((option) => option.optOut === undefined),
  );
  /** As recusas, agrupadas depois das opções. */
  protected readonly optOutChoiceOptions = computed(() =>
    this.currentChoiceOptions().filter((option) => option.optOut !== undefined),
  );

  /** Identificador do título do bloco de recusas, único por instância e pergunta. */
  protected readonly optOutTitleId = computed(
    () => `quick-fill-opt-out-title-${this.uid}-${this.currentStep()?.itemId}`,
  );
  /** Identificador da dica do bloco de recusas, único por instância e pergunta. */
  protected readonly optOutHintId = computed(
    () => `quick-fill-opt-out-hint-${this.uid}-${this.currentStep()?.itemId}`,
  );

  /** Opção marcada na escolha única; a recusa usa o valor de interface. */
  protected readonly selectedSingleValue = computed<string | undefined>(() => {
    const answer = this.currentAnswer();
    return answer?.optOut === undefined ? answer?.selectedOption : optOutUiValue(answer.optOut);
  });

  /** Dica de atalhos conforme o tipo da pergunta atual. */
  protected readonly currentHint = computed<string>(() => {
    const labels = this.labels();
    switch (this.currentStep()?.itemType) {
      case ChecklistQuestionType.SingleChoice:
        return this.withShortcutCount(labels.choiceHint ?? DEFAULT_QUICK_FILL_LABELS.choiceHint);
      case ChecklistQuestionType.MultipleChoice:
        return this.withShortcutCount(
          labels.multipleHint ?? DEFAULT_QUICK_FILL_LABELS.multipleHint,
        );
      case ChecklistQuestionType.RestrictedText:
        return labels.textHint ?? DEFAULT_QUICK_FILL_LABELS.textHint ?? '';
      default:
        return labels.shortcutHint;
    }
  });

  /** Última opção que recebeu o foco, para o `tabindex` itinerante do grupo de rádio. */
  private readonly focusedOptionId = linkedSignal<string | undefined, string | null>({
    source: () => this.currentStep()?.key,
    computation: () => null,
  });

  /** Única opção da escolha única que entra na ordem de Tab: a focada, senão a marcada, senão a primeira. */
  protected readonly tabbableOptionId = computed<string | null>(() => {
    const options = this.currentChoiceOptions();
    const selected = this.selectedSingleValue();
    const current =
      options.find((option) => option.id === this.focusedOptionId()) ??
      options.find((option) => option.value === selected) ??
      options[0];
    return current?.id ?? null;
  });

  /** Indica se a opção "outro" está selecionada no passo atual. */
  protected readonly isOtherOptionSelected = computed<boolean>(() => {
    const step = this.currentStep();
    const answer = this.currentAnswer();
    if (!step || !answer) {
      return false;
    }
    if (step.itemType === ChecklistQuestionType.SingleChoice) {
      return answer.selectedOption === OTHER_OPTION_VALUE;
    }
    if (step.itemType === ChecklistQuestionType.MultipleChoice) {
      return (answer.selectedOptions ?? []).includes(OTHER_OPTION_VALUE);
    }
    return false;
  });

  /** Texto livre da opção "outro" do passo atual. */
  protected readonly currentOtherText = computed<string>(
    () => this.currentAnswer()?.otherText ?? '',
  );

  /** Texto livre do passo atual (perguntas de texto restrito). */
  protected readonly currentCustomText = computed<string>(
    () => this.currentAnswer()?.customText ?? '',
  );

  /** Limite de caracteres do texto restrito do passo atual. */
  protected readonly currentMaxTextLength = computed<number>(
    () => this.currentStep()?.item.maxLength ?? 300,
  );

  /** Limite de caracteres do texto da opção "outro". */
  protected readonly currentOtherMaxLength = computed<number>(
    () => this.currentStep()?.item.maxLength ?? DEFAULT_OTHER_TEXT_MAX_LENGTH,
  );

  /** Indica se o passo atual já possui resposta. */
  protected readonly isCurrentStepAnswered = computed<boolean>(() => {
    const step = this.currentStep();
    if (!step) {
      return false;
    }
    if (step.itemType === ChecklistQuestionType.ScaleMatrix) {
      // `NotApplicable` vale 0: respondida significa escala definida, nunca valor truthy.
      return this.currentScaleId() !== undefined;
    }
    return isQuestionAnswered(step.item, this.currentAnswer());
  });

  /** O avanço fica bloqueado enquanto a pergunta atual não tiver resposta. */
  protected readonly nextBlocked = computed<boolean>(
    () => this.canGoNext() && !this.isCurrentStepAnswered(),
  );

  /** Controla o alerta exibido só após uma tentativa de avanço bloqueada. */
  protected readonly showIncompleteAlert = signal(false);

  /** Texto do tooltip do botão Próximo bloqueado. */
  protected readonly nextBlockedTooltip = computed<string>(
    () => this.labels().nextBlocked ?? DEFAULT_QUICK_FILL_LABELS.nextBlocked ?? '',
  );

  /** Texto do alerta exibido após tentativa de avanço sem resposta. */
  protected readonly incompleteAlertText = computed<string>(
    () => this.labels().incompleteAlert ?? DEFAULT_QUICK_FILL_LABELS.incompleteAlert ?? '',
  );

  /** Só a pergunta do passo atual, com a janela visível, pode ser marcada como revisada. */
  protected readonly isCurrentStepPrefilled = computed<boolean>(
    () =>
      this.currentAnswer()?.reviewStatus === ChecklistReviewStatusType.Prefilled &&
      this.currentStep() !== null,
  );

  /** Indica se existe passo anterior (inclusive a partir da tela de conclusão). */
  protected readonly canGoPrev = computed<boolean>(() =>
    this.isShowingCompletionScreen() ? this.steps().length > 0 : this.safeIndex() > 0,
  );
  /** Indica se existe próximo passo. */
  protected readonly canGoNext = computed<boolean>(
    () => !this.isShowingCompletionScreen() && this.safeIndex() < this.steps().length - 1,
  );
  /** Indica se o checklist pode ser finalizado (valor explícito ou todos os itens respondidos). */
  protected readonly isReadyToFinish = computed<boolean>(() => {
    const explicit = this.isComplete();
    if (explicit !== undefined) {
      return explicit;
    }
    return this.areAllItemsAnswered(this.groups(), this.answers());
  });

  /**
   * Registra os efeitos que retomam o primeiro passo pendente ao abrir, mantêm a pergunta atual quando os passos mudam de
   * ordem, voltam ao passo pendente quando uma resposta é limpa na conclusão e notificam a visibilidade da tela de
   * conclusão.
   */
  constructor() {
    effect(() => {
      const isOpen = this.visible();
      const steps = this.steps();
      const answers = this.answers();
      const complete = this.isReadyToFinish();

      if (isOpen && !this.wasVisible) {
        this.hasUserInteracted = false;
        this.currentIndex.set(this.resolveResumeIndex(steps, answers, complete));
      } else if (isOpen && this.wasVisible && !untracked(() => this.hasUserInteracted)) {
        this.currentIndex.set(this.resolveResumeIndex(steps, answers, complete));
      }
      this.wasVisible = isOpen;
    });

    effect(() => {
      const steps = this.steps();
      untracked(() => this.keepCurrentStep(steps));
    });

    effect(() => {
      const complete = this.isReadyToFinish();
      const showingCompletion = untracked(() => this.isShowingCompletionScreen());
      if (this.wasReadyToFinish && !complete && showingCompletion) {
        const steps = untracked(() => this.steps());
        const answers = untracked(() => this.answers());
        this.currentIndex.set(this.resolveResumeIndex(steps, answers, false));
      }
      this.wasReadyToFinish = complete;
    });

    effect(() => {
      this.completionScreenChange.emit(this.visible() && this.isShowingCompletionScreen());
    });
  }

  /**
   * Quando a sequência muda (ex.: troca de idioma reordena as perguntas) depois de alguma interação, volta à mesma
   * pergunta e papel pela chave do passo; a tela de conclusão continua sendo a de conclusão.
   */
  private keepCurrentStep(steps: readonly QuickFillStep[]): void {
    const previous = this.previousSteps;
    this.previousSteps = steps;
    if (!this.hasUserInteracted || previous === steps || previous.length === 0) {
      return;
    }
    const index = this.currentIndex();
    if (index >= previous.length) {
      this.currentIndex.set(steps.length);
      return;
    }
    const nextIndex = steps.findIndex((step) => step.key === previous[index].key);
    if (nextIndex >= 0) {
      this.currentIndex.set(nextIndex);
    }
  }

  /** Trata os atalhos de teclado globais: Escape fecha, números respondem, `0` limpa e setas navegam. */
  @HostListener('window:keydown', ['$event'])
  protected onWindowKeydown(event: KeyboardEvent): void {
    if (!this.visible() || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (isInteractiveInputTarget(event.target)) {
      return;
    }

    if (event.key === 'Escape') {
      if (!this.inline()) {
        event.preventDefault();
        this.closeModal();
      }
      return;
    }

    if (this.isShowingCompletionScreen()) {
      if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        this.prevStep();
      }
      return;
    }

    const step = this.currentStep();
    if (!step) {
      return;
    }

    if (this.tryApplyStepShortcut(event, step)) {
      return;
    }

    if (isClearShortcut(event)) {
      event.preventDefault();
      this.clearCurrentStep();
      return;
    }

    this.applyArrowNavigation(event);
  }

  /** Aplica o atalho numérico ao passo atual (escala ou escolha) e indica se a tecla foi consumida. */
  private tryApplyStepShortcut(
    event: KeyboardEvent,
    step: NonNullable<ReturnType<QuickFillWizardModalComponent['currentStep']>>,
  ): boolean {
    const shortcutIndex = parseShortcutIndex(event);
    if (shortcutIndex === null) {
      return false;
    }

    if (step.itemType === ChecklistQuestionType.ScaleMatrix) {
      const targetScale = this.orderedScales()[shortcutIndex];
      if (targetScale) {
        event.preventDefault();
        this.toggleScaleByShortcut(this.getScaleValue(targetScale));
      }
      return true;
    }

    if (
      step.itemType === ChecklistQuestionType.SingleChoice ||
      step.itemType === ChecklistQuestionType.MultipleChoice
    ) {
      const targetOption = this.currentChoiceOptions()[shortcutIndex];
      if (targetOption) {
        event.preventDefault();
        if (step.itemType === ChecklistQuestionType.SingleChoice) {
          this.onSingleOptionClick(targetOption.value);
        } else {
          this.toggleMultipleOption(targetOption.value);
        }
      }
      return true;
    }

    return false;
  }

  /** Atalho numérico da escala: o número da escala já marcada desmarca sem avançar. */
  private toggleScaleByShortcut(scaleId: ScaleId): void {
    if (this.currentScaleId() === scaleId) {
      this.clearCurrentStep();
      return;
    }
    this.selectScale(scaleId);
  }

  /** Navega entre os passos pelas setas do teclado. */
  private applyArrowNavigation(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowLeft':
        event.preventDefault();
        this.prevStep();
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        event.preventDefault();
        this.onNextClick();
        break;
    }
  }

  /** Fecha o modal quando o clique ocorre diretamente no fundo. */
  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }

  /** Propaga o fechamento do diálogo ao componente pai. */
  protected onDialogVisibleChange(nextVisible: boolean): void {
    if (!nextVisible) {
      this.visibleChange.emit(false);
    }
  }

  /** Solicita o fechamento do assistente. */
  protected closeModal(): void {
    this.visibleChange.emit(false);
  }

  /** Volta ao passo anterior (ou ao último passo, a partir da tela de conclusão). */
  protected prevStep(): void {
    this.hasUserInteracted = true;
    this.showIncompleteAlert.set(false);
    if (this.isShowingCompletionScreen()) {
      this.currentIndex.set(Math.max(0, this.steps().length - 1));
      return;
    }
    if (this.canGoPrev()) {
      this.currentIndex.set(this.safeIndex() - 1);
    }
  }

  /** Clique/seta de avanço: bloqueia quando a pergunta atual não tem resposta e mostra o alerta. */
  protected onNextClick(): void {
    if (this.nextBlocked()) {
      this.showIncompleteAlert.set(true);
      return;
    }
    this.nextStep();
  }

  /** Avança ao próximo passo, se existir. */
  protected nextStep(): void {
    this.hasUserInteracted = true;
    this.showIncompleteAlert.set(false);
    if (this.canGoNext()) {
      this.currentIndex.set(this.safeIndex() + 1);
    }
  }

  /** Registra a escala escolhida no passo atual e avança. */
  protected selectScale(scaleId: ScaleId): void {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.ScaleMatrix) {
      return;
    }

    this.hasUserInteracted = true;
    this.emitStepScale(step, scaleId);
    this.advanceAfterAnswer(step);
  }

  /** Registra a opção única escolhida e avança, exceto para "outro". */
  protected selectSingleOption(optionId: string): void {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.SingleChoice) {
      return;
    }

    this.hasUserInteracted = true;
    const optOut = this.findOptOut(optionId);
    if (optOut !== undefined) {
      this.emitOptOut(step, optOut);
      this.advanceAfterAnswer(step);
      return;
    }
    if (step.item.allowOtherOption) {
      this.answerChange.emit({
        itemId: step.itemId,
        patch: {
          selectedOption: optionId,
          otherText: optionId === OTHER_OPTION_VALUE ? this.resumedOtherText(step) : undefined,
        },
      });
    } else {
      this.answerChange.emit({
        itemId: step.itemId,
        patch: { selectedOption: optionId },
      });
    }

    if (optionId !== OTHER_OPTION_VALUE) {
      this.advanceAfterAnswer(step);
    }
  }

  /**
   * Clique (ou Enter/Espaço) numa opção de escolha única: na já marcada desmarca, sem avançar. Desmarcar a recusa
   * mantém o rascunho do texto em memória; desmarcar uma opção comum limpa a resposta.
   */
  protected onSingleOptionClick(optionId: string): void {
    const step = this.currentStep();
    if (step && this.selectedSingleValue() === optionId) {
      if (this.findOptOut(optionId) === undefined) {
        this.clearCurrentStep();
        return;
      }
      this.hasUserInteracted = true;
      this.emitOptOut(step, undefined);
      return;
    }
    this.selectSingleOption(optionId);
  }

  /** Guarda a opção focada no grupo de rádio. */
  protected onOptionFocus(optionId: string): void {
    this.focusedOptionId.set(optionId);
  }

  /**
   * Teclado do grupo de rádio: setas, Home e End movem o foco entre as opções sem marcar (marcar avança a pergunta) e
   * não chegam ao atalho global de trocar de pergunta.
   */
  protected onRadioGroupKeydown(event: KeyboardEvent): void {
    const target = event.target;
    const group = event.currentTarget;
    if (!(target instanceof HTMLElement) || !(group instanceof HTMLElement)) {
      return;
    }
    const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
    const index = radios.indexOf(target);
    const nextIndex = index < 0 ? null : resolveRadioIndex(event.key, index, radios.length);
    if (nextIndex === null) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    radios[nextIndex].focus();
  }

  /** Alterna uma opção da escolha múltipla, mantendo o texto de "outro" coerente. */
  protected toggleMultipleOption(optionId: string): void {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.MultipleChoice) {
      return;
    }

    this.hasUserInteracted = true;
    const optOut = this.findOptOut(optionId);
    if (optOut !== undefined) {
      this.emitOptOut(step, this.currentAnswer()?.optOut === optOut ? undefined : optOut);
      return;
    }
    const current = this.currentAnswer()?.selectedOptions ?? [];
    const checked = !current.includes(optionId);
    const nextSelectedOptions = checked
      ? [...current, optionId]
      : current.filter((id) => id !== optionId);

    if (step.item.allowOtherOption) {
      const hasOther = nextSelectedOptions.includes(OTHER_OPTION_VALUE);
      this.answerChange.emit({
        itemId: step.itemId,
        patch: {
          selectedOptions: nextSelectedOptions,
          otherText: hasOther ? this.resumedOtherText(step) : undefined,
        },
      });
      return;
    }

    this.answerChange.emit({
      itemId: step.itemId,
      patch: { selectedOptions: nextSelectedOptions },
    });
  }

  /** Marca ou desmarca a recusa no passo de texto. */
  protected onTextOptOutChange(optOut: ChecklistOptOutType | undefined): void {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.RestrictedText) {
      return;
    }
    this.hasUserInteracted = true;
    this.emitOptOut(step, optOut);
  }

  /** Recusa representada por uma opção da lista, ou `undefined`. O 0 é válido. */
  private findOptOut(optionId: string): ChecklistOptOutType | undefined {
    return this.currentChoiceOptions().find((option) => option.id === optionId)?.optOut;
  }

  /** Marca ou desmarca a recusa do passo. */
  private emitOptOut(step: QuickFillStep, optOut: ChecklistOptOutType | undefined): void {
    this.answerChange.emit({
      itemId: step.itemId,
      patch: this.drafts.toggle(step.item, this.currentAnswer(), optOut),
    });
  }

  /** Texto de "outro" atual ou o guardado antes de uma recusa. */
  private resumedOtherText(step: QuickFillStep): string {
    return this.drafts.resumeOtherText(step.itemId, this.currentAnswer());
  }

  /** Preenche `{count}` com a quantidade de opções com atalho numérico (no máximo 9). */
  private withShortcutCount(hint: string | undefined): string {
    // Com as duas recusas há sempre ao menos três opções: não existe dica no singular.
    const count = Math.min(this.currentChoiceOptions().length, 9);
    return (hint ?? '').replace('{count}', String(count));
  }

  /** Indica se a opção, ou a recusa, está marcada na escolha múltipla atual. O 0 é válido. */
  protected isMultipleOptionSelected(optionId: string): boolean {
    const answer = this.currentAnswer();
    if (answer?.optOut !== undefined) {
      return optOutUiValue(answer.optOut) === optionId;
    }
    return (answer?.selectedOptions ?? []).includes(optionId);
  }

  /** Extrai o valor do evento de entrada do texto de "outro". */
  protected onOtherTextEvent(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.onOtherTextInput(event.target.value);
    }
  }

  /** Registra o texto de "outro" (limitado ao tamanho máximo) e seleciona a opção correspondente. */
  protected onOtherTextInput(value: string): void {
    const step = this.currentStep();
    if (!step) {
      return;
    }

    this.hasUserInteracted = true;
    const maxLen = this.currentOtherMaxLength();
    const bounded = value.length > maxLen ? value.slice(0, maxLen) : value;

    if (step.itemType === ChecklistQuestionType.SingleChoice) {
      this.answerChange.emit({
        itemId: step.itemId,
        patch: {
          selectedOption: OTHER_OPTION_VALUE,
          otherText: bounded,
        },
      });
      return;
    }

    if (step.itemType === ChecklistQuestionType.MultipleChoice) {
      const current = this.currentAnswer()?.selectedOptions ?? [];
      const selectedOptions = current.includes(OTHER_OPTION_VALUE)
        ? [...current]
        : [...current, OTHER_OPTION_VALUE];
      this.answerChange.emit({
        itemId: step.itemId,
        patch: {
          selectedOptions,
          otherText: bounded,
        },
      });
    }
  }

  /** Extrai o valor do evento de entrada do texto restrito. */
  protected onCustomTextEvent(event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      this.onCustomTextInput(event.target.value);
    }
  }

  /** Registra o texto restrito do passo atual, limitado ao tamanho máximo. */
  protected onCustomTextInput(value: string): void {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.RestrictedText) {
      return;
    }

    this.hasUserInteracted = true;
    const maxLen = this.currentMaxTextLength();
    const bounded = value.length > maxLen ? value.slice(0, maxLen) : value;
    this.answerChange.emit({
      itemId: step.itemId,
      patch: { customText: bounded },
    });
  }

  /** Emite o item do passo como revisado e marca a interação do usuário. */
  protected onCurrentStepReviewed(itemId: string): void {
    // Evita que o resume automático salte as próximas pré-preenchidas sem a pessoa vê-las.
    this.hasUserInteracted = true;
    this.itemsReviewed.emit([itemId]);
  }

  /** Limpa a resposta do passo atual conforme o tipo da pergunta. */
  protected clearCurrentStep(): void {
    const step = this.currentStep();
    if (!step) {
      return;
    }

    this.hasUserInteracted = true;
    this.drafts.forget(step.itemId);

    switch (step.itemType) {
      case ChecklistQuestionType.ScaleMatrix:
        this.emitStepScale(step, undefined);
        break;
      case ChecklistQuestionType.SingleChoice:
        this.answerChange.emit({
          itemId: step.itemId,
          patch: { selectedOption: undefined, otherText: undefined, optOut: undefined },
        });
        break;
      case ChecklistQuestionType.MultipleChoice:
        this.answerChange.emit({
          itemId: step.itemId,
          patch: { selectedOptions: [], otherText: undefined, optOut: undefined },
        });
        break;
      case ChecklistQuestionType.RestrictedText:
        this.answerChange.emit({
          itemId: step.itemId,
          patch: { customText: '', optOut: undefined },
        });
        break;
    }
  }

  /** Emite o texto do passo atual (grupo, item, papel e escala escolhida) para leitura em voz alta. */
  protected emitCurrentStepReadAloud(): void {
    const step = this.currentStep();
    if (!step) {
      return;
    }

    const parts = [step.groupTitle, step.itemLabel];
    if (step.roleLabel) {
      parts.push(step.roleLabel);
    }
    const selectedId = this.currentScaleId();
    if (selectedId !== undefined) {
      parts.push(this.getScaleLabel(selectedId));
    }
    this.readAloud.emit(parts.join('. '));
  }

  /** Retorna o valor de resposta associado à escala. */
  protected getScaleValue(scale: ScaleOption): ScaleId {
    return getScaleAnswerValue(scale);
  }

  /** Resolve o rótulo traduzido da escala para exibição. */
  protected resolveScaleDisplayLabel(scale: ScaleOption): string {
    return resolveScaleLabel(scale, this.texts().scales);
  }

  /** Resolve o rótulo traduzido a partir do identificador da escala. */
  protected getScaleLabel(scaleId: ScaleId): string {
    const matched = this.orderedScales().find(
      (scale) => scale.id === scaleId || getScaleAnswerValue(scale) === scaleId,
    );
    if (matched) {
      return resolveScaleLabel(matched, this.texts().scales);
    }
    const legacyKey = scaleLevelToLegacyKey(scaleId);
    return this.texts().scales[legacyKey] ?? legacyKey;
  }

  /** Obtém a escala respondida no passo, conforme o papel (primário ou secundário). */
  protected getStepScaleId(step: QuickFillStep): ScaleId | undefined {
    const answer = getItemAnswer(this.answers(), step.itemId);
    if (!answer) {
      return undefined;
    }
    return step.roleField === 'primaryScale' ? answer.primaryScale : answer.secondaryScale;
  }

  /** Emite o patch da escala do papel do passo. */
  private emitStepScale(step: QuickFillStep, scaleId: ScaleId | undefined): void {
    const patch: Partial<ItemResponseValue> =
      step.roleField === 'primaryScale' ? { primaryScale: scaleId } : { secondaryScale: scaleId };

    this.answerChange.emit({ itemId: step.itemId, patch });
  }

  /**
   * Avança após responder; no último passo, abre a conclusão quando o checklist fica completo pela
   * mesma regra do progresso e do modo Guiado (o item recém-respondido conta como respondido, pois
   * `answers()` só é atualizado depois do patch emitido).
   */
  private advanceAfterAnswer(answeredStep: QuickFillStep): void {
    if (this.canGoNext()) {
      this.nextStep();
      return;
    }
    const answers = this.answers();
    const allItemsAnswered = this.areAllItemsAnswered(this.groups(), answers, answeredStep.itemId);
    const allStepsAnswered = this.steps().every(
      (candidate) => candidate.key === answeredStep.key || this.isStepAnswered(candidate, answers),
    );
    if (allItemsAnswered || allStepsAnswered) {
      this.currentIndex.set(this.steps().length);
    }
  }

  /**
   * Indica se todas as perguntas têm resposta efetiva, com a mesma regra do progresso: na escala
   * de papel duplo basta um papel marcado. `answeredItemId` é tratado como já respondido.
   */
  private areAllItemsAnswered(
    groups: readonly GroupDefinition[],
    answers: Readonly<Record<string, ItemResponseValue>>,
    answeredItemId?: string,
  ): boolean {
    return (
      groups.length > 0 &&
      groups.every(
        (group) =>
          group.items.length > 0 &&
          group.items.every(
            (item) =>
              item.id === answeredItemId ||
              isQuestionAnswered(item, getItemAnswer(answers, item.id)),
          ),
      )
    );
  }

  /** Indica se o passo possui resposta. */
  private isStepAnswered(
    step: QuickFillStep,
    answers: Readonly<Record<string, ItemResponseValue>>,
  ): boolean {
    const answer = getItemAnswer(answers, step.itemId);
    if (step.itemType === ChecklistQuestionType.ScaleMatrix) {
      if (!answer) {
        return false;
      }
      return (
        (step.roleField === 'primaryScale' ? answer.primaryScale : answer.secondaryScale) !==
        undefined
      );
    }
    return isQuestionAnswered(step.item, answer);
  }

  /**
   * Calcula o índice de retomada: o total (tela de conclusão) quando o checklist está completo,
   * como no modo Guiado; senão, o primeiro passo sem resposta.
   */
  private resolveResumeIndex(
    steps: readonly QuickFillStep[],
    answers: Readonly<Record<string, ItemResponseValue>>,
    complete: boolean,
  ): number {
    if (steps.length === 0) {
      return 0;
    }
    if (complete) {
      return steps.length;
    }
    const firstUnanswered = steps.findIndex((step) => !this.isStepAnswered(step, answers));
    return firstUnanswered === -1 ? steps.length : firstUnanswered;
  }
}
