import { A11yModule } from '@angular/cdk/a11y';
import { BreakpointObserver } from '@angular/cdk/layout';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { finalize, map, take } from 'rxjs';
import {
  CompletionBannerComponent,
  openRoleExplanation,
  roleExplanationLabel,
  OptOutChoicesComponent,
} from '../../../../shared/components';
import { ReviewOnVisibleDirective } from '../../../../shared/directives';
import {
  getScaleAnswerValue,
  GroupDefinition,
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
  ScaleField,
  ScaleId,
  ScaleOption,
} from '../../../../core/models';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import { I18nService, UiFeedbackHostService } from '../../../../core/services';
import { getItemAnswer, isQuestionAnswered } from '../../utils/checklist-view.helpers';
import {
  buildQuickFillSteps,
  isQuickFillStepAnswered,
  missingStepRoles,
  QuickFillStep,
} from '../../utils/quick-fill-steps';
import {
  buildSkipPatch,
  isSkipped,
  resolvePresentedItemScales,
  resolveScalePresentation,
} from '../../../../core/utils/scale-presentation.helper';
import {
  QuickFillRoleModel,
  QuickFillScaleChoice,
  QuickFillScalePanelsComponent,
  QuickFillScalePanelsModel,
} from '../quick-fill-scale-panels';
import { DEFAULT_QUICK_FILL_LABELS, QuickFillLabels } from './quick-fill-labels';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistVersionType,
  scaleLevelToLegacyKey,
} from '../../../../core/models/enums';
import { OptOutTextDrafts } from '../../../../core/utils/opt-out-text-drafts';
import { RoleIconComponent } from '../role-icon';
import {
  SkipQuestionLinkComponent,
  SkipQuestionLinkTexts,
} from '../../../../shared/components/skip-question-link';
import {
  QUICK_FILL_PRIMARY_KEYS,
  QUICK_FILL_SECONDARY_KEYS,
  QuickFillKeyAction,
  resolveQuickFillKey,
} from '../../../../core/utils/quick-fill-keys';
import {
  isExternalOverlayTarget,
  isInteractiveInputTarget,
} from '../../../../core/utils/keyboard-targets';

export { DEFAULT_QUICK_FILL_LABELS };
export type { QuickFillLabels };

/** Opção de escolha apresentada no passo atual, inclusive a opção "outro". */
export interface QuickFillChoiceOption {
  readonly id: string;
  readonly value: string;
  readonly label: string;
  readonly isOther: boolean;
  /** Presente só nas recusas ("Não se aplica" = 0 é válido). */
  readonly optOut?: ChecklistOptOutType;
}

/** Consulta de mídia dos aparelhos só de toque. */
const TOUCH_ONLY_QUERY = '(hover: none) and (pointer: coarse)';

/** Contador usado para gerar identificadores únicos de DOM por instância do componente. */
let nextQuickFillUid = 0;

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
    QuickFillScalePanelsComponent,
    ReviewOnVisibleDirective,
    RoleIconComponent,
    SkipQuestionLinkComponent,
  ],
  templateUrl: './quick-fill-wizard-modal.component.html',
  styleUrl: './quick-fill-wizard-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickFillWizardModalComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  /** "Usar a mesma resposta nos dois" ligada em `ui-behavior.json`. */
  private readonly sameAnswerEnabled = inject(UI_BEHAVIOR_CONFIG).quickFill.sameAnswerEnabled;

  /** Sem cursor não há tooltip: no toque ele cobriria as opções. */
  protected readonly isTouchOnly = toSignal(
    this.breakpoints.observe(TOUCH_ONLY_QUERY).pipe(map((state) => state.matches)),
    { initialValue: this.breakpoints.isMatched(TOUCH_ONLY_QUERY) },
  );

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
  /** Edição do catálogo; a Simplificada usa três botões, o botão Pular e o atalho S. */
  readonly versionType = input<ChecklistVersionType>(ChecklistVersionType.Minimal);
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
  /** Evita diálogos duplicados e bloqueia atalhos enquanto uma confirmação está aberta. */
  private isConfirmingAction = false;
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
  /** O checklist esteve incompleto desde a última conclusão exibida: a resposta que o completar a abre. */
  private completionPending = false;
  /** Último item que a pessoa respondeu aqui: só o passo dele antecipa a conclusão antes do último passo. */
  private answeredItemId: string | undefined;
  /** Estado anterior de "checklist concluído", para detectar quando uma resposta é limpa. */
  private wasReadyToFinish = false;
  /** Última tela desenhada (chave da pergunta, ou vazio na conclusão), para reconhecer a troca de pergunta. */
  private renderedKey: string | undefined;

  /** Botões e Pular da edição atual. */
  protected readonly presentation = computed(() =>
    resolveScalePresentation({
      schemaVersion: '',
      versionType: this.versionType(),
      scales: this.scales(),
      groups: [],
    }),
  );

  /** Escalas do item atual, recortadas aos botões (sem o 0 na Simplificada). */
  protected readonly buttonScales = computed<readonly ScaleOption[]>(() =>
    resolvePresentedItemScales(
      this.presentation(),
      resolveItemScales(this.scales(), this.currentStep()?.item),
    ),
  );

  /** Todas as escalas do item, inclusive o 0, para o rótulo do papel pulado. */
  protected readonly orderedScales = computed<readonly ScaleOption[]>(() =>
    resolveItemScales(this.scales(), this.currentStep()?.item),
  );

  /** Um passo por pergunta, na ordem dos grupos e itens. */
  protected readonly steps = computed<readonly QuickFillStep[]>(() =>
    buildQuickFillSteps(this.groups(), this.texts(), this.label('singleRole')),
  );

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

  /** Posição atual (0 a 100), contando a pergunta aberta; na conclusão, 100. */
  readonly positionPercentage = computed<number>(() => {
    const total = this.steps().length;
    return total === 0 || this.isShowingCompletionScreen()
      ? 100
      : ((this.safeIndex() + 1) / total) * 100;
  });

  /** Passo atual, ou `null` sem passos ou na tela de conclusão. */
  protected readonly currentStep = computed<QuickFillStep | null>(() => {
    const steps = this.steps();
    if (steps.length === 0 || this.isShowingCompletionScreen()) {
      return null;
    }
    return steps[this.safeIndex()] ?? null;
  });

  /**
   * Escalas emitidas e ainda não refletidas em `answers()`: duas teclas seguidas chegam antes da atualização da entrada.
   * É descartado sempre que as respostas chegam de novo: o componente pai precisa trocar a referência de `answers` a
   * cada patch (atualização imutável), senão o valor pendente prevalece.
   */
  private readonly pendingScales = linkedSignal<
    Readonly<Record<string, ItemResponseValue>>,
    Readonly<Record<string, ItemResponseValue>>
  >({
    source: () => this.answers(),
    computation: () => ({}),
  });

  /** Resposta do item do passo atual, somada às escalas ainda pendentes. */
  protected readonly currentAnswer = computed<ItemResponseValue | undefined>(() => {
    const step = this.currentStep();
    if (!step) {
      return undefined;
    }
    return getItemAnswer(this.effectiveAnswers(), step.itemId);
  });

  /** Lado tocado ou focado; volta ao automático a cada resposta e a cada pergunta. */
  private readonly chosenRole = linkedSignal<string | undefined, number | null>({
    source: () => this.currentStep()?.key,
    computation: () => null,
  });

  /** Nomes dos papéis do passo atual ainda sem resposta. */
  private readonly missingRoleNames = computed<readonly string[]>(() => {
    const step = this.currentStep();
    return step ? missingStepRoles(step, this.currentAnswer()).map((role) => role.label) : [];
  });

  /** Anúncio do lado que falta quando só um dos dois foi respondido. */
  protected readonly missingSideAnnouncement = computed<string>(() => {
    const step = this.currentStep();
    const missing = this.missingRoleNames();
    return step?.roles.length === 2 && missing.length === 1 ? this.missingText(missing) : '';
  });

  /** Modelo dos lados da pergunta de escala; `null` nos demais tipos. */
  protected readonly panelsModel = computed<QuickFillScalePanelsModel | null>(() => {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.ScaleMatrix) {
      return null;
    }
    const answer = this.currentAnswer();
    const firstMissing = step.roles.findIndex((role) => answer?.[role.field] === undefined);
    return {
      idPrefix: `quick-fill-${this.uid}-${step.itemId}`,
      questionLabel: step.itemLabel,
      scales: this.buttonScales().map((scale) => ({
        value: getScaleAnswerValue(scale),
        label: resolveScaleLabel(scale, this.texts().scales),
        icon: scale.icon,
        color: scale.color,
        contrastColor: scale.contrastColor,
      })),
      roles: step.roles.map((role, index) => {
        const selected = answer?.[role.field];
        const keys = index === 0 ? QUICK_FILL_PRIMARY_KEYS : QUICK_FILL_SECONDARY_KEYS;
        return {
          ...role,
          infoLabel: this.roleInfoLabel(role.label),
          keys: keys.slice(0, this.buttonScales().length),
          selected,
          answerLabel: selected === undefined ? undefined : this.getScaleLabel(selected),
        };
      }),
      activeRole: this.chosenRole() ?? Math.max(0, firstMissing),
      sameAnswerEnabled: this.sameAnswerEnabled,
      texts: {
        answered: this.label('answered'),
        pending: this.label('pending'),
        change: this.label('change'),
        answer: this.label('answer'),
        same: this.label('sameAnswer'),
        clear: this.label('clear'),
        clearTitle: this.labels().clearKey,
      },
      trio: this.presentation().skip !== null,
    };
  });

  /** Botão Pular ao lado do Próximo; `null` fora da Simplificada e fora das perguntas de escala. */
  protected readonly skipModel = computed<{
    readonly skipped: boolean;
    readonly questionTitle: string;
    readonly texts: SkipQuestionLinkTexts;
  } | null>(() => {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.ScaleMatrix || this.presentation().skip === null) {
      return null;
    }
    return {
      skipped: isSkipped(
        this.currentAnswer(),
        step.roles.map((role) => role.field),
      ),
      questionTitle: step.itemLabel,
      texts: {
        skip: this.label('questionSkip'),
        hint: this.label('questionSkipHint'),
        skipped: this.label('questionSkipped'),
      },
    };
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
        return labels.textHint ?? DEFAULT_QUICK_FILL_LABELS.textHint;
      default: {
        const [primary, secondary] = this.currentStep()?.roles ?? [];
        const simplified = this.presentation().skip !== null;
        if (!secondary) {
          return simplified ? this.label('shortcutHintSimplified') : labels.shortcutHint;
        }
        return this.label(this.dualHintKey(simplified))
          .replace('{primary}', primary.label)
          .replace('{secondary}', secondary.label);
      }
    }
  });

  /** Chave da dica das perguntas de dois papéis, conforme a edição e o "mesma resposta". */
  private dualHintKey(
    simplified: boolean,
  ): 'dualHintSimplified' | 'dualHint' | 'dualHintWithoutSame' {
    if (simplified) {
      return 'dualHintSimplified';
    }
    return this.sameAnswerEnabled ? 'dualHint' : 'dualHintWithoutSame';
  }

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
      return this.missingRoleNames().length === 0;
    }
    return isQuestionAnswered(step.item, this.currentAnswer());
  });

  /** O avanço fica bloqueado enquanto a pergunta atual não tiver resposta. */
  protected readonly nextBlocked = computed<boolean>(
    () => this.currentStep() !== null && !this.isCurrentStepAnswered(),
  );

  /** Identificador da descrição do Próximo bloqueado nos aparelhos sem tooltip. */
  protected readonly nextDescriptionId = computed(() => `quick-fill-next-hint-${this.uid}`);

  /** Controla o alerta exibido só após uma tentativa de avanço bloqueada. */
  protected readonly showIncompleteAlert = signal(false);

  /** Texto do tooltip do botão Próximo bloqueado; com dois papéis, diz qual falta. */
  protected readonly nextBlockedTooltip = computed<string>(() => this.blockedText('nextBlocked'));

  /** Texto do alerta exibido após tentativa de avanço sem resposta. */
  protected readonly incompleteAlertText = computed<string>(() =>
    this.blockedText('incompleteAlert'),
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
  /** Indica se a pergunta atual é a última. */
  private readonly isLastStep = computed<boolean>(
    () => this.safeIndex() >= this.steps().length - 1,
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

    // O progresso conta a escala com um papel só; por isso a pendência só é baixada quando a conclusão aparece.
    effect(() => {
      if (this.isShowingCompletionScreen()) {
        this.completionPending = false;
      } else if (!this.isReadyToFinish()) {
        this.completionPending = true;
      }
    });

    effect(() => {
      this.completionScreenChange.emit(this.visible() && this.isShowingCompletionScreen());
    });

    afterRenderEffect(() => {
      const key = this.isShowingCompletionScreen() ? '' : this.currentStep()?.key;
      untracked(() => this.revealQuestionOnChange(key));
    });
  }

  /** Leva o foco à pergunta atual (ou à conclusão) e só rola se o título dela estiver fora da área visível. */
  focusQuestion(): void {
    this.host.nativeElement
      .querySelector<HTMLElement>('.quick-fill__current, .quick-fill--completed')
      ?.focus({ preventScroll: true });
    const title = this.host.nativeElement.querySelector('.quick-fill__current-item');
    this.revealQuestion((title?.getBoundingClientRect().bottom ?? 0) > window.innerHeight);
  }

  /**
   * Ao trocar de pergunta, mostra o topo do cartão se ele ficou acima da área visível ou atrás do cabeçalho. Não age na
   * abertura. A folga do cabeçalho vem do `scroll-padding-top` da página, e a animação segue o `scroll-behavior` do CSS,
   * desligado com movimento reduzido.
   */
  private revealQuestionOnChange(key: string | undefined): void {
    const previous = this.renderedKey;
    this.renderedKey = key;
    if (!key || previous === undefined || previous === key) {
      return;
    }
    if (this.hasUserInteracted) {
      this.revealQuestion();
    }
  }

  /** Rola até o topo do cartão se ele está escondido acima ou se `force`; o diálogo tem rolagem própria. */
  private revealQuestion(force = false): void {
    if (!this.inline()) {
      return;
    }
    const card = this.host.nativeElement.querySelector<HTMLElement>('.quick-fill__current');
    const header = card?.ownerDocument.querySelector('[role="banner"]');
    const covered = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
    if (card && (force || card.getBoundingClientRect().top < covered)) {
      card.scrollIntoView?.({ block: 'start' });
    }
  }

  /**
   * Quando a sequência muda (ex.: troca de idioma reordena as perguntas) depois de alguma interação, volta à mesma
   * pergunta pela chave do passo; a tela de conclusão continua sendo a de conclusão.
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

  /** Trata os atalhos globais: Escape fecha, números e letras respondem, `=` repete, `0` limpa e setas navegam. */
  @HostListener('window:keydown', ['$event'])
  protected onWindowKeydown(event: KeyboardEvent): void {
    if (
      !this.visible() ||
      this.isConfirmingAction ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    if (
      isInteractiveInputTarget(event.target) ||
      isExternalOverlayTarget(event.target, this.host.nativeElement)
    ) {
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

    const action = resolveQuickFillKey(event);
    // Desligada, a tecla `=` segue como uma tecla sem atalho, inclusive quando mantida pressionada.
    // Fora da Simplificada, S também não é atalho.
    if (
      action === null ||
      (action.kind === 'same' && !this.sameAnswerEnabled) ||
      (action.kind === 'skip' && this.presentation().skip === null)
    ) {
      this.applyArrowNavigation(event);
      return;
    }
    // Tecla mantida pressionada não responde as perguntas seguintes nem alterna a marcação.
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    this.applyKeyAction(event, action, step);
  }

  /** Aplica o atalho ao passo atual; letra e `=` só existem nas perguntas de dois papéis. */
  private applyKeyAction(
    event: KeyboardEvent,
    action: QuickFillKeyAction,
    step: QuickFillStep,
  ): void {
    switch (action.kind) {
      case 'clear':
        event.preventDefault();
        this.clearCurrentStep();
        break;
      case 'skip':
        event.preventDefault();
        this.toggleSkip();
        break;
      case 'same':
        if (step.roles.length === 2) {
          event.preventDefault();
          this.applySameAnswer();
        }
        break;
      case 'answer':
        if (step.itemType === ChecklistQuestionType.ScaleMatrix) {
          this.toggleScaleByShortcut(event, step, action.roleIndex, action.position);
        } else if (action.roleIndex === 0) {
          this.applyChoiceShortcut(event, step, action.position);
        }
        break;
    }
  }

  /** Atalho numérico da escolha única ou múltipla. */
  private applyChoiceShortcut(event: KeyboardEvent, step: QuickFillStep, position: number): void {
    const option = this.currentChoiceOptions()[position];
    if (!option) {
      return;
    }
    event.preventDefault();
    if (step.itemType === ChecklistQuestionType.SingleChoice) {
      this.onSingleOptionClick(option.value);
    } else {
      this.toggleMultipleOption(option.value);
    }
  }

  /** Atalho da escala: a tecla da escala já marcada desmarca aquele papel, sem avançar. */
  private toggleScaleByShortcut(
    event: KeyboardEvent,
    step: QuickFillStep,
    roleIndex: number,
    position: number,
  ): void {
    const role = step.roles[roleIndex];
    const scale = this.buttonScales()[position];
    if (!role || !scale) {
      return;
    }
    event.preventDefault();
    const value = getScaleAnswerValue(scale);
    if (this.currentAnswer()?.[role.field] === value) {
      this.hasUserInteracted = true;
      this.drafts.forget(step.itemId);
      this.emitScales(step, { [role.field]: undefined });
      return;
    }
    this.selectScale({ roleIndex, value });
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

  /**
   * Clique/seta de avanço: bloqueia a pergunta sem resposta. No último passo com pendências em outras perguntas, leva à
   * primeira pendente.
   */
  protected onNextClick(): void {
    const step = this.currentStep();
    if (!step) {
      return;
    }
    if (this.nextBlocked()) {
      this.showIncompleteAlert.set(true);
      return;
    }
    if (!this.advance(step) && this.isLastStep()) {
      this.goToStep(this.resolveResumeIndex(this.steps(), this.effectiveAnswers(), false));
    }
  }

  /** Vai ao passo pedido; o total de passos é a tela de conclusão. */
  private goToStep(index: number): void {
    this.hasUserInteracted = true;
    this.showIncompleteAlert.set(false);
    this.currentIndex.set(index);
  }

  /**
   * Pular marca "Não se aplica" em todos os papéis e avança pelo mesmo caminho do Próximo; numa pergunta já pulada,
   * limpa e permanece (RN-05).
   */
  protected toggleSkip(): void {
    const step = this.currentStep();
    if (step?.itemType !== ChecklistQuestionType.ScaleMatrix || this.presentation().skip === null) {
      return;
    }
    this.hasUserInteracted = true;
    const fields = step.roles.map((role) => role.field);
    const wasSkipped = isSkipped(this.currentAnswer(), fields);
    this.emitScales(step, buildSkipPatch(this.currentAnswer(), fields));
    if (!wasSkipped) {
      this.onNextClick();
    }
  }

  /** Registra a escala de um papel e avança quando todos os papéis da pergunta têm resposta. */
  protected selectScale(choice: QuickFillScaleChoice): void {
    const step = this.currentStep();
    const role = step?.roles[choice.roleIndex];
    if (!step || !role) {
      return;
    }

    this.hasUserInteracted = true;
    this.emitScales(step, { [role.field]: choice.value });
    if (missingStepRoles(step, this.currentAnswer()).length === 0) {
      this.advance(step);
    }
  }

  /**
   * Copia a resposta para o outro papel (vale a do primeiro) e avança, pedindo confirmação antes. Com os dois lados
   * já iguais não há o que confirmar.
   */
  protected applySameAnswer(): void {
    const step = this.currentStep();
    const answer = this.currentAnswer();
    const value = answer?.primaryScale ?? answer?.secondaryScale;
    if (this.isConfirmingAction || step?.roles.length !== 2 || value === undefined) {
      return;
    }

    const primary = answer?.primaryScale;
    const secondary = answer?.secondaryScale;
    if (primary === secondary) {
      this.executeApplySameAnswer(step, value);
      return;
    }

    // Só fala em substituição quando o outro lado já tem uma resposta diferente.
    const replaces = primary !== undefined && secondary !== undefined;
    const message = this.label(replaces ? 'sameAnswerConfirmMessage' : 'sameAnswerFillMessage')
      .replaceAll('{answer}', this.getScaleLabel(value))
      .replaceAll('{primary}', step.roles[0].label)
      .replaceAll('{secondary}', step.roles[1].label);

    this.isConfirmingAction = true;
    this.feedbackHost
      .confirm({
        title: this.label('sameAnswerConfirmTitle'),
        message,
        confirmLabel: this.label('sameAnswerConfirmYes'),
        icon: 'fa-solid fa-copy',
      })
      .pipe(
        take(1),
        finalize(() => {
          this.isConfirmingAction = false;
        }),
      )
      .subscribe((confirmed) => {
        if (confirmed) {
          this.executeApplySameAnswer(step, value);
        }
      });
  }

  private executeApplySameAnswer(step: QuickFillStep, value: ScaleId): void {
    this.hasUserInteracted = true;
    this.emitScales(step, { primaryScale: value, secondaryScale: value });
    this.advance(step);
  }

  /** Guarda o lado tocado ou focado. */
  protected onActiveRoleChange(roleIndex: number): void {
    this.chosenRole.set(roleIndex);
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
      this.advance(step);
      return;
    }
    if (step.item.allowOtherOption) {
      this.emitAnswer({
        itemId: step.itemId,
        patch: {
          selectedOption: optionId,
          otherText: optionId === OTHER_OPTION_VALUE ? this.resumedOtherText(step) : undefined,
        },
      });
    } else {
      this.emitAnswer({
        itemId: step.itemId,
        patch: { selectedOption: optionId },
      });
    }

    if (optionId !== OTHER_OPTION_VALUE) {
      this.advance(step);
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
        this.executeClearCurrentStep(step);
        return;
      }
      this.hasUserInteracted = true;
      this.emitOptOut(step, undefined);
      return;
    }
    this.selectSingleOption(optionId);
  }

  /** `Enter` ou `Espaço` mantido pressionado não pode agir nas perguntas seguintes. */
  protected onActivationKeydown(event: KeyboardEvent): void {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
    }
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
      this.emitAnswer({
        itemId: step.itemId,
        patch: {
          selectedOptions: nextSelectedOptions,
          otherText: hasOther ? this.resumedOtherText(step) : undefined,
        },
      });
      return;
    }

    this.emitAnswer({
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
    this.emitAnswer({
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
      this.emitAnswer({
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
      this.emitAnswer({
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
    this.emitAnswer({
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

  /** Pede confirmação e, se aceito, limpa a resposta do passo atual conforme o tipo da pergunta. */
  protected clearCurrentStep(): void {
    const step = this.currentStep();
    if (this.isConfirmingAction || !step || !this.hasStepContent(step, this.currentAnswer())) {
      return;
    }

    this.isConfirmingAction = true;
    this.feedbackHost
      .confirm({
        title: this.label('clearConfirmTitle'),
        message: this.label('clearConfirmMessage'),
        confirmLabel: this.label('clearConfirmYes'),
        icon: 'fa-solid fa-eraser',
        danger: true,
      })
      .pipe(
        take(1),
        finalize(() => {
          this.isConfirmingAction = false;
        }),
      )
      .subscribe((confirmed) => {
        if (confirmed) {
          this.executeClearCurrentStep(step);
        }
      });
  }

  private hasStepContent(step: QuickFillStep, answer: ItemResponseValue | undefined): boolean {
    if (!answer) {
      return false;
    }
    switch (step.itemType) {
      case ChecklistQuestionType.ScaleMatrix:
        return step.roles.some((role) => answer[role.field] !== undefined);
      case ChecklistQuestionType.SingleChoice:
        return (
          answer.selectedOption !== undefined ||
          answer.otherText !== undefined ||
          answer.optOut !== undefined
        );
      case ChecklistQuestionType.MultipleChoice:
        return (
          (answer.selectedOptions?.length ?? 0) > 0 ||
          answer.otherText !== undefined ||
          answer.optOut !== undefined
        );
      case ChecklistQuestionType.RestrictedText:
        return (answer.customText?.trim().length ?? 0) > 0 || answer.optOut !== undefined;
    }
  }

  private executeClearCurrentStep(step: QuickFillStep): void {
    this.hasUserInteracted = true;
    this.drafts.forget(step.itemId);

    switch (step.itemType) {
      case ChecklistQuestionType.ScaleMatrix:
        this.emitScales(
          step,
          Object.fromEntries(step.roles.map((role) => [role.field, undefined])),
        );
        break;
      case ChecklistQuestionType.SingleChoice:
        this.emitAnswer({
          itemId: step.itemId,
          patch: { selectedOption: undefined, otherText: undefined, optOut: undefined },
        });
        break;
      case ChecklistQuestionType.MultipleChoice:
        this.emitAnswer({
          itemId: step.itemId,
          patch: { selectedOptions: [], otherText: undefined, optOut: undefined },
        });
        break;
      case ChecklistQuestionType.RestrictedText:
        this.emitAnswer({
          itemId: step.itemId,
          patch: { customText: '', optOut: undefined },
        });
        break;
    }
  }

  /** Emite a pergunta uma vez e, nas de escala, o nome e a resposta de cada papel, para leitura em voz alta. */
  protected emitCurrentStepReadAloud(): void {
    const step = this.currentStep();
    if (!step) {
      return;
    }

    const roles = this.panelsModel()?.roles ?? [];
    this.readAloud.emit(
      [
        step.groupTitle,
        step.itemLabel,
        ...roles.map((role) => `${role.label}: ${role.answerLabel ?? this.label('pending')}`),
      ].join('. '),
    );
  }

  /** Resolve o rótulo traduzido a partir do identificador da escala, inclusive o 0 do papel pulado. */
  private getScaleLabel(scaleId: ScaleId): string {
    const matched =
      this.scales().find(
        (scale) => scale.id === scaleId || getScaleAnswerValue(scale) === scaleId,
      ) ??
      this.orderedScales().find(
        (scale) => scale.id === scaleId || getScaleAnswerValue(scale) === scaleId,
      );
    if (matched) {
      return resolveScaleLabel(matched, this.texts().scales);
    }
    const legacyKey = scaleLevelToLegacyKey(scaleId);
    return this.texts().scales[legacyKey] ?? legacyKey;
  }

  /** Emite a resposta dada pela pessoa e guarda qual item ela respondeu. */
  private emitAnswer(change: { itemId: string; patch: Partial<ItemResponseValue> }): void {
    this.answeredItemId = change.itemId;
    this.answerChange.emit(change);
  }

  /** Emite o patch das escalas alteradas e o guarda até `answers()` refleti-lo. */
  private emitScales(
    step: QuickFillStep,
    patch: Partial<Pick<ItemResponseValue, ScaleField>>,
  ): void {
    this.chosenRole.set(null);
    this.pendingScales.update((pending) => ({
      ...pending,
      [step.itemId]: { ...getItemAnswer(pending, step.itemId), ...patch },
    }));
    this.emitAnswer({ itemId: step.itemId, patch });
  }

  /** Respostas recebidas, somadas às escalas ainda pendentes. */
  private effectiveAnswers(): Readonly<Record<string, ItemResponseValue>> {
    const answers = this.answers();
    const pending = Object.entries(this.pendingScales());
    if (pending.length === 0) {
      return answers;
    }
    const result: Record<string, ItemResponseValue> = { ...answers };
    for (const [itemId, patch] of pending) {
      result[itemId] = { ...getItemAnswer(answers, itemId), ...patch };
    }
    return result;
  }

  /** Abre a explicação da pergunta em um modal, como nos outros modos. */
  protected openInfoPopup(step: QuickFillStep): void {
    this.feedbackHost.modalAlert({
      title: step.itemLabel,
      message: step.itemTooltip.trim(),
      icon: 'fa-solid fa-circle-info',
    });
  }

  /** Nome acessível do botão que explica o papel, no idioma atual. */
  private roleInfoLabel(roleName: string): string {
    this.i18n.currentLang();
    return roleExplanationLabel(this.i18n, roleName);
  }

  /** Abre a legenda explicativa do papel (ex.: Top/Bottom vs. Dom/Sub) ao clicar/tocar no ícone. */
  protected openRoleInfoPopup(role: QuickFillRoleModel): void {
    openRoleExplanation(this.feedbackHost, role.label, role.tooltip);
  }

  /** Rótulo informado ou o padrão. */
  protected label(key: keyof typeof DEFAULT_QUICK_FILL_LABELS): string {
    return this.labels()[key] ?? DEFAULT_QUICK_FILL_LABELS[key];
  }

  /** Aviso com o nome dos papéis que faltam. */
  private missingText(roleNames: readonly string[]): string {
    return this.label('roleMissing').replace('{role}', roleNames.join(', '));
  }

  /** Aviso do bloqueio: nas perguntas de dois papéis diz o que falta. */
  private blockedText(fallback: 'nextBlocked' | 'incompleteAlert'): string {
    return this.currentStep()?.roles.length === 2
      ? this.missingText(this.missingRoleNames())
      : this.label(fallback);
  }

  /**
   * Avança a partir de um passo respondido. No último passo, abre a conclusão com o checklist completo pelo progresso ou
   * com todos os passos respondidos. Antes dele, só quando a resposta do passo completa o checklist e nenhum passo fica
   * pendente (o progresso conta a escala com um lado só). Fora isso segue para o próximo; no último devolve `false`.
   * O item do passo conta como respondido, pois `answers()` só é atualizado depois do patch emitido.
   */
  private advance(step: QuickFillStep): boolean {
    const answers = this.effectiveAnswers();
    const isLast = this.isLastStep();
    const progressComplete = this.areAllItemsAnswered(this.groups(), answers, step.itemId);
    const allStepsAnswered = this.steps().every(
      (candidate) => candidate.key === step.key || isQuickFillStepAnswered(candidate, answers),
    );
    const opensCompletion = isLast
      ? progressComplete || allStepsAnswered
      : this.completionPending &&
        this.answeredItemId === step.itemId &&
        progressComplete &&
        allStepsAnswered;
    if (opensCompletion) {
      this.goToStep(this.steps().length);
      return true;
    }
    if (isLast) {
      return false;
    }
    this.goToStep(this.safeIndex() + 1);
    return true;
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
    const firstUnanswered = steps.findIndex((step) => !isQuickFillStepAnswered(step, answers));
    return firstUnanswered === -1 ? steps.length : firstUnanswered;
  }
}
