import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
  DestroyRef,
  ElementRef,
  inject,
} from '@angular/core';
import {
  isExternalOverlayTarget,
  isInteractiveInputTarget,
} from '../../../../core/utils/keyboard-targets';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ResolvedRolePairLabels,
  ScaleOption,
} from '../../../../core/models';
import { ChecklistReviewStatusType, ChecklistVersionType } from '../../../../core/models/enums';
import {
  CompletionBannerComponent,
  DynamicQuestionItemComponent,
  SkipQuestionLinkComponent,
  SkipQuestionLinkTexts,
} from '../../../../shared/components';
import {
  countGroupAnsweredItems,
  getGroupDescription,
  getGroupTitle,
  getItemAnswer,
  getItemLabel,
  getItemRoleLabels,
  getItemTooltip,
  isDualRoleScaleItem,
  isGroupFilled,
} from '../../utils/checklist-view.helpers';
import { ChecklistStepRailComponent } from './checklist-step-rail.component';
import { buildGroupSkip, GroupSkip, ItemAnswerChange } from '../../utils/group-skip';

/** Rótulos textuais exibidos pelo stepper do checklist. */
export interface ChecklistStepperLabels {
  readonly modeTitle: string;
  readonly stepLabel: string;
  readonly stepOfLabel: string;
  readonly prevStep: string;
  readonly nextStep: string;
  readonly reviewTitle: string;
  readonly reviewSubtitle: string;
  readonly expandAll: string;
  readonly collapseAll: string;
  readonly expandCategory?: string;
  readonly collapseCategory?: string;
  readonly finish: string;
  readonly otherPlaceholder: string;
  readonly noResults: string;
  readonly readAloud: string;
  readonly stepIncompleteAlert?: string;
  /** Dica do atalho de teclado do modo Guiado. */
  readonly shortcutHint?: string;
  readonly prefilledBadge?: string;
  readonly prefilledBadgeAria?: string;
}

/** Rótulos padrão do stepper, usados quando nenhum conjunto traduzido é informado. */
export const DEFAULT_CHECKLIST_STEPPER_LABELS: ChecklistStepperLabels = {
  modeTitle: 'Guiado (Passos)',
  stepLabel: 'Passo',
  stepOfLabel: 'de',
  prevStep: 'Passo Anterior',
  nextStep: 'Próximo Passo',
  reviewTitle: 'Revisão Final',
  reviewSubtitle:
    'Todas as categorias estão abertas abaixo para revisão rápida. Você pode recolher ou expandir cada bloco e ajustar qualquer resposta antes de exportar.',
  expandAll: 'Expandir tudo',
  collapseAll: 'Recolher tudo',
  expandCategory: 'Expandir categoria',
  collapseCategory: 'Recolher categoria',
  finish: 'Finalizar e Exportar',
  otherPlaceholder: 'Descreva brevemente sua preferência...',
  noResults: 'Nenhum item encontrado para os filtros aplicados.',
  readAloud: 'Ouvir leitura deste item',
  stepIncompleteAlert: 'Preencha todos os itens deste passo antes de avançar.',
  shortcutHint: 'Atalho: ← e → mudam de passo.',
};

/** Controles em que a seta, vinda do teclado, muda de opção em vez de mudar de passo. */
const RADIO_SELECTOR = '[role="radio"], input[type="radio"]';

/** Teclas modificadoras sozinhas, que não dizem se a pessoa está navegando pelo teclado. */
const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta']);

/** Indica se o evento é uma seta horizontal sem modificador, ainda não tratada por outro componente. */
function isPlainStepArrow(event: KeyboardEvent): boolean {
  return (
    (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.defaultPrevented
  );
}

/** Assistente de categorias em passos que termina em uma revisão com acordeão expandido por padrão. */
@Component({
  selector: 'app-checklist-stepper',
  imports: [
    MatExpansionModule,
    MatButtonModule,
    MatTooltipModule,
    CompletionBannerComponent,
    DynamicQuestionItemComponent,
    SkipQuestionLinkComponent,
    ChecklistStepRailComponent,
  ],
  templateUrl: './checklist-stepper.component.html',
  styleUrl: './checklist-stepper.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistStepperComponent {
  /** Categorias que formam os passos. */
  readonly groups = input.required<readonly GroupDefinition[]>();
  /** Opções de escala disponíveis para as respostas. */
  readonly scales = input.required<readonly ScaleOption[]>();
  /** Edição do catálogo, repassada a cada pergunta; a Simplificada tem o Pular em grupo. */
  readonly versionType = input<ChecklistVersionType>(ChecklistVersionType.Minimal);
  /** Textos do botão Pular em grupo; `null` oculta o botão. */
  readonly skipTexts = input<SkipQuestionLinkTexts | null>(null);
  /** Respostas atuais indexadas pelo identificador do item. */
  readonly answers = input.required<Readonly<Record<string, ItemResponseValue>>>();
  /** Índice do passo ativo (o último índice é a revisão). */
  readonly activeStep = input.required<number>();
  /** Textos resolvidos (já traduzidos) usados nos títulos e rótulos. */
  readonly texts = input.required<ResolvedPreviewTexts>();
  /** Rótulos do stepper. */
  readonly labels = input<ChecklistStepperLabels>(DEFAULT_CHECKLIST_STEPPER_LABELS);
  /** Total de itens respondidos. */
  readonly answeredCount = input<number>(0);
  /** Total de itens do checklist. */
  readonly totalCount = input<number>(0);
  /** Percentual de progresso (0 a 100). */
  readonly progressPercentage = input<number>(0);
  /** Rótulo do indicador de progresso. */
  readonly progressLabel = input<string>('Progresso');
  /** Indica que a moldura (progresso e trilha) é renderizada por um host externo. */
  readonly externalChromeHost = input<boolean>(false);
  /** Título do banner de conclusão. */
  readonly completionTitle = input<string>('Checklist concluído!');
  /** Mensagem do banner de conclusão. */
  readonly completionMessage = input<string>(
    'Todas as questões visíveis foram respondidas. Você já pode revisar suas escolhas ou exportar seu resultado.',
  );
  /** Rótulo da ação de revisar respostas no banner de conclusão. */
  readonly reviewLabel = input<string>('Revisar respostas');
  /** Rótulo da ação de exportar no banner de conclusão. */
  readonly exportLabel = input<string>('Exportar');
  /** Quando verdadeiro no passo final, abre a revisão em acordeão em vez do banner de conclusão. */
  readonly preferReviewDetail = input<boolean>(false);

  /** Emite o novo passo ativo. */
  readonly activeStepChange = output<number>();
  /** IDs dos itens pré-preenchidos do passo deixado ao avançar; emitido antes de `activeStepChange`. */
  readonly itemsReviewed = output<readonly string[]>();
  /** Emite o patch de resposta de um item alterado. */
  readonly answerChange = output<{ itemId: string; patch: Partial<ItemResponseValue> }>();
  /** Emite o lote do Pular em grupo, para uma única atualização do estado. */
  readonly answersChange = output<readonly ItemAnswerChange[]>();
  /** Emite o item cuja leitura em voz alta foi solicitada. */
  readonly readItemAloud = output<ItemDefinition>();
  /** Emite o grupo cuja leitura em voz alta foi solicitada. */
  readonly readGroupAloud = output<GroupDefinition>();
  /** Emite um texto livre para leitura em voz alta. */
  readonly readTextAloud = output<string>();
  /** Emite quando o usuário finaliza o checklist. */
  readonly finishChecklist = output<void>();

  /** Identificadores dos passos bloqueados por itens não preenchidos. */
  readonly invalidStepIds = signal<ReadonlySet<string>>(new Set());
  /** Grupos recolhidos manualmente no passo atual. */
  protected readonly collapsedGroupIds = signal<ReadonlySet<string>>(new Set());
  /** Índices dos painéis expandidos na revisão. */
  protected readonly expandedReviewValues = signal<number[]>([]);
  /** Controla o alerta de passo incompleto. */
  protected readonly showIncompleteAlert = signal<boolean>(false);
  /** Quando falso no passo final com checklist completo, exibe apenas o banner de conclusão (estilo quick-fill). */
  protected readonly showReviewDetail = signal<boolean>(false);
  /** Indica se o passo anterior já era o de revisão, para detectar a entrada nele. */
  private wasOnReviewStep = false;
  /** Elemento do componente, usado para delimitar os atalhos de teclado. */
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Há um Pular em grupo aguardando as respostas para avançar. */
  private isAdvancingAfterSkip = false;
  /** Indica que a última interação foi de mouse ou toque: a opção focada não está sendo percorrida pelo teclado. */
  private isPointerInteraction = false;

  /** Índice do passo de revisão, posicionado após o último grupo. */
  protected readonly reviewStepIndex = computed<number>(() => this.groups().length);

  /** Passo ativo limitado ao intervalo válido. */
  protected readonly safeStep = computed<number>(() => {
    const maxStep = this.groups().length;
    return Math.min(Math.max(0, this.activeStep()), maxStep);
  });

  /** Indica se o passo ativo é o de revisão. */
  protected readonly isReviewStep = computed<boolean>(
    () => this.groups().length > 0 && this.safeStep() >= this.groups().length,
  );

  /** Grupo do passo ativo, ou `null` na revisão. */
  protected readonly currentGroup = computed<GroupDefinition | null>(() => {
    if (this.isReviewStep()) {
      return null;
    }
    return this.groups()[this.safeStep()] ?? null;
  });

  /** Indica se existe passo anterior. */
  protected readonly canGoPrev = computed<boolean>(() => this.safeStep() > 0);

  /** Texto do alerta e do tooltip de passo incompleto, vindo dos rótulos traduzidos. */
  protected readonly stepIncompleteText = computed<string>(
    () =>
      this.labels().stepIncompleteAlert ??
      DEFAULT_CHECKLIST_STEPPER_LABELS.stepIncompleteAlert ??
      '',
  );

  /** O passo atual só precisa de valores (inclusive pré-preenchidos) para liberar o avanço. */
  protected readonly isCurrentStepCompleted = computed<boolean>(() => {
    const group = this.currentGroup();
    return group ? this.isGroupFilledStep(group) : true;
  });

  /** Indica se o usuário pode avançar a partir do passo atual. */
  protected readonly canAdvanceCurrentStep = computed<boolean>(() => this.isCurrentStepCompleted());

  /** Indica se todos os grupos estão completamente respondidos. */
  protected readonly areAllGroupsCompleted = computed<boolean>(
    () => this.groups().length > 0 && this.groups().every((group) => this.isGroupCompleted(group)),
  );

  /** Indica se o banner de conclusão está visível no lugar da revisão detalhada. */
  protected readonly isShowingCompletionScreen = computed<boolean>(
    () => this.isReviewStep() && this.areAllGroupsCompleted() && !this.showReviewDetail(),
  );

  /** Indica se todos os painéis da revisão estão expandidos. */
  protected readonly areAllReviewPanelsExpanded = computed<boolean>(
    () => this.groups().length > 0 && this.expandedReviewValues().length >= this.groups().length,
  );

  /** Rótulo do botão que alterna expandir/recolher tudo na revisão. */
  protected readonly reviewToggleLabel = computed<string>(() =>
    this.areAllReviewPanelsExpanded() ? this.labels().collapseAll : this.labels().expandAll,
  );

  /**
   * Registra os efeitos que controlam a entrada no passo de revisão e
   * o desbloqueio dos passos inválidos conforme as respostas mudam.
   */
  constructor() {
    this.listenToArrowKeys();

    effect(() => {
      this.answers();
      if (this.isAdvancingAfterSkip) {
        this.isAdvancingAfterSkip = false;
        untracked(() => this.goNextStep());
      }
    });

    effect(() => {
      const groups = this.groups();
      const onReview = this.isReviewStep();
      const complete = this.areAllGroupsCompleted();

      if (!onReview) {
        untracked(() => {
          this.showReviewDetail.set(false);
          this.expandedReviewValues.set([]);
        });
      } else if (!this.wasOnReviewStep) {
        // Entrada no passo final: conclusão (100%), revisão forçada, ou acordeão se incompleto.
        untracked(() => {
          if (this.preferReviewDetail() || !complete) {
            this.showReviewDetail.set(true);
            this.expandedReviewValues.set(groups.map((_, index) => index));
          } else {
            this.showReviewDetail.set(false);
            this.expandedReviewValues.set([]);
          }
        });
      } else if (this.preferReviewDetail() && !untracked(() => this.showReviewDetail())) {
        untracked(() => this.openReviewDetail());
      } else if (!complete && !untracked(() => this.showReviewDetail())) {
        untracked(() => {
          this.showReviewDetail.set(true);
          if (groups.length > 0 && this.expandedReviewValues().length === 0) {
            this.expandedReviewValues.set(groups.map((_, index) => index));
          }
        });
      }

      this.wasOnReviewStep = onReview;
    });

    effect(() => {
      const groups = this.groups();
      const answers = this.answers();
      const current = this.currentGroup();

      untracked(() => {
        const currentInvalid = this.invalidStepIds();
        if (currentInvalid.size > 0) {
          let changed = false;
          const next = new Set(currentInvalid);
          for (const group of groups) {
            const unblocked =
              group.id === current?.id
                ? isGroupFilled(group, answers)
                : countGroupAnsweredItems(group, answers) >= group.items.length;
            if (next.has(group.id) && unblocked) {
              next.delete(group.id);
              changed = true;
            }
          }
          if (changed) {
            this.invalidStepIds.set(next);
          }
        }

        if (current && isGroupFilled(current, answers)) {
          this.showIncompleteAlert.set(false);
        }
      });
    });
  }

  /** Indica se é possível ir ao passo alvo sem pular grupos incompletos. */
  protected canAdvanceTo(targetIndex: number): boolean {
    const currentStep = this.safeStep();
    if (targetIndex <= currentStep) {
      return true;
    }

    const groups = this.groups();
    const limit = Math.min(targetIndex, groups.length);
    for (let i = 0; i < limit; i++) {
      const passes =
        i === currentStep ? this.isGroupFilledStep(groups[i]) : this.isGroupCompleted(groups[i]);
      if (!passes) {
        return false;
      }
    }
    return true;
  }

  /** Indica se o grupo não vazio já possui valores em todos os itens (pré-preenchidos contam). */
  private isGroupFilledStep(group: GroupDefinition): boolean {
    return group.items.length > 0 && isGroupFilled(group, this.answers());
  }

  /** Lista os IDs dos itens pré-preenchidos do grupo. */
  private prefilledItemIds(group: GroupDefinition | null): readonly string[] {
    if (!group) {
      return [];
    }
    const answers = this.answers();
    return group.items
      .filter(
        (item) =>
          getItemAnswer(answers, item.id)?.reviewStatus === ChecklistReviewStatusType.Prefilled,
      )
      .map((item) => item.id);
  }

  /**
   * Navega para o passo informado; bloqueia o avanço, marca o passo inválido e exibe o alerta
   * quando há itens pendentes, e emite os itens pré-preenchidos revisados ao avançar.
   */
  selectStep(stepIndex: number): void {
    const groups = this.groups();
    const maxStep = groups.length;
    const clamped = Math.min(Math.max(0, stepIndex), maxStep);
    const currentStep = this.safeStep();

    if (clamped > currentStep && !this.canAdvanceTo(clamped)) {
      const current = this.currentGroup();
      const blockingGroup =
        current && !this.isGroupFilledStep(current)
          ? current
          : groups
              .slice(0, Math.min(clamped, groups.length))
              .find((group) => !this.isGroupCompleted(group));

      if (blockingGroup) {
        this.invalidStepIds.update((prev) => {
          const next = new Set(prev);
          next.add(blockingGroup.id);
          return next;
        });
        if (this.collapsedGroupIds().has(blockingGroup.id)) {
          this.collapsedGroupIds.update((prev) => {
            const next = new Set(prev);
            next.delete(blockingGroup.id);
            return next;
          });
        }
      }
      this.showIncompleteAlert.set(true);
      return;
    }

    this.showIncompleteAlert.set(false);
    if (clamped > currentStep) {
      const reviewedIds = this.prefilledItemIds(this.currentGroup());
      if (reviewedIds.length > 0) {
        this.itemsReviewed.emit(reviewedIds);
      }
    }
    this.activeStepChange.emit(clamped);
  }

  /** Volta ao passo anterior (ou ao último grupo, se estiver no banner de conclusão). */
  protected goPrevStep(): void {
    if (this.isShowingCompletionScreen()) {
      this.selectStep(this.groups().length - 1);
      return;
    }
    if (this.canGoPrev()) {
      this.selectStep(this.safeStep() - 1);
    }
  }

  /** Avança ao próximo passo, se existir. */
  protected goNextStep(): void {
    const next = this.safeStep() + 1;
    if (next <= this.groups().length) {
      this.selectStep(next);
    }
  }

  /**
   * Liga as setas ← e → à navegação dos passos, só no modo Guiado. A fase de captura atende a opção clicada, antes
   * que a escala ou o rádio nativo consumam a seta; o restante é tratado na subida, quando já se sabe se outro
   * componente usou a tecla.
   */
  private listenToArrowKeys(): void {
    const onPointerDown = (): void => {
      this.isPointerInteraction = true;
    };
    const onCapture = (event: KeyboardEvent): void => this.onKeydownCapture(event);
    const onBubble = (event: KeyboardEvent): void => this.onKeydownBubble(event);

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onCapture, true);
    window.addEventListener('keydown', onBubble);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onCapture, true);
      window.removeEventListener('keydown', onBubble);
    });
  }

  /** Registra o uso do teclado e intercepta a seta sobre uma opção que foi clicada ou tocada. */
  private onKeydownCapture(event: KeyboardEvent): void {
    if (!event.key.startsWith('Arrow')) {
      if (!MODIFIER_KEYS.has(event.key)) {
        this.isPointerInteraction = false;
      }
      return;
    }
    const target = event.target;
    if (
      !this.isPointerInteraction ||
      this.preferReviewDetail() ||
      !isPlainStepArrow(event) ||
      !(target instanceof HTMLElement) ||
      !target.matches(RADIO_SELECTOR) ||
      !this.host.nativeElement.contains(target)
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) {
      this.navigateByArrow(event.key);
    }
  }

  /** Muda de passo com a seta quando nenhum campo, opção, menu ou diálogo está com o teclado. */
  private onKeydownBubble(event: KeyboardEvent): void {
    const target = event.target;
    if (
      this.preferReviewDetail() ||
      event.repeat ||
      !isPlainStepArrow(event) ||
      isInteractiveInputTarget(target) ||
      (target instanceof Element && target.matches(RADIO_SELECTOR)) ||
      isExternalOverlayTarget(target, this.host.nativeElement) ||
      document.querySelector('[aria-modal="true"]') !== null
    ) {
      return;
    }
    event.preventDefault();
    this.navigateByArrow(event.key);
  }

  /** Repete o botão correspondente à seta: mesmo caminho de navegação e mesmo destino do foco. */
  private navigateByArrow(key: string): void {
    if (this.groups().length === 0) {
      return;
    }
    const isBack = key === 'ArrowLeft';
    if (isBack ? !this.canGoPrev() : this.isReviewStep()) {
      return;
    }
    const host = this.host.nativeElement;
    if (host.contains(document.activeElement)) {
      host
        .querySelector<HTMLElement>(isBack ? '.stepper__prev-btn' : '.stepper__next-btn')
        ?.focus({ preventScroll: true });
    }
    if (isBack) {
      this.goPrevStep();
    } else {
      this.goNextStep();
    }
  }

  /**
   * Aplica o Pular em grupo e avança. O avanço espera as respostas voltarem pela entrada; desfazer não avança.
   */
  protected onGroupSkip(skip: GroupSkip): void {
    this.isAdvancingAfterSkip = !skip.allSkipped;
    this.answersChange.emit(skip.changes);
  }

  /** Navega para o passo de revisão. */
  goToReviewStep(): void {
    this.selectStep(this.reviewStepIndex());
  }

  /** Abre a revisão detalhada com todos os painéis expandidos. */
  openReviewDetail(): void {
    this.showReviewDetail.set(true);
    this.expandedReviewValues.set(this.groups().map((_, index) => index));
  }

  /** Expande todos os painéis da revisão. */
  protected expandAllReviewPanels(): void {
    this.expandedReviewValues.set(this.groups().map((_, index) => index));
  }

  /** Recolhe todos os painéis da revisão. */
  protected collapseAllReviewPanels(): void {
    this.expandedReviewValues.set([]);
  }

  /** Alterna entre expandir e recolher todos os painéis da revisão. */
  protected toggleAllReviewPanels(): void {
    if (this.areAllReviewPanelsExpanded()) {
      this.collapseAllReviewPanels();
      return;
    }
    this.expandAllReviewPanels();
  }

  /** Indica se o painel de revisão do índice está expandido. */
  protected isReviewPanelExpanded(index: number): boolean {
    return this.expandedReviewValues().includes(index);
  }

  /** Sincroniza o estado de expansão de um painel da revisão. */
  protected onReviewPanelToggled(index: number, expanded: boolean): void {
    this.expandedReviewValues.update((current) => {
      const exists = current.includes(index);
      if (expanded && !exists) {
        return [...current, index];
      }
      if (!expanded && exists) {
        return current.filter((item) => item !== index);
      }
      return current;
    });
  }

  /** Repassa a alteração de resposta de um item ao componente pai. */
  protected onItemAnswerChange(itemId: string, patch: Partial<ItemResponseValue>): void {
    this.answerChange.emit({ itemId, patch });
  }

  /** Pular em grupo sobre o passo atual; `null` fora da Simplificada. */
  protected readonly groupSkip = computed<GroupSkip | null>(() => {
    if (this.versionType() !== ChecklistVersionType.Simplified || this.skipTexts() === null) {
      return null;
    }
    const group = this.currentGroup();
    const open = group && !this.isGroupCollapsed(group.id) ? [group] : [];
    return buildGroupSkip(open, this.answers());
  });

  /** Indica se o grupo está recolhido. */
  protected isGroupCollapsed(groupId: string): boolean {
    return this.collapsedGroupIds().has(groupId);
  }

  /** Alterna o estado recolhido/expandido do grupo. */
  protected toggleGroupCollapsed(groupId: string): void {
    this.collapsedGroupIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  }

  /** Alterna o grupo sem propagar o clique ao painel pai. */
  protected onGroupToggleButtonClick(event: MouseEvent, groupId: string): void {
    event.stopPropagation();
    this.toggleGroupCollapsed(groupId);
  }

  /** Monta o texto da revisão (título, subtítulo e grupos) e solicita sua leitura em voz alta. */
  protected onReadReviewAloud(): void {
    const labels = this.labels();
    const groupTitles = this.groups().map((group) => this.groupTitle(group));
    const text = [labels.reviewTitle, labels.reviewSubtitle, ...groupTitles]
      .map((part) => part.replace(/\s+/g, ' ').trim())
      .filter((part) => part.length > 0)
      .join('. ');
    this.readTextAloud.emit(text);
  }

  /** Retorna o tooltip de expandir/recolher conforme o estado do grupo. */
  protected groupToggleTooltip(group: GroupDefinition): string {
    return this.isGroupCollapsed(group.id)
      ? (this.labels().expandCategory ?? DEFAULT_CHECKLIST_STEPPER_LABELS.expandCategory!)
      : (this.labels().collapseCategory ?? DEFAULT_CHECKLIST_STEPPER_LABELS.collapseCategory!);
  }

  /** Retorna o rótulo acessível do botão de expandir/recolher, com o título do grupo. */
  protected groupToggleAriaLabel(group: GroupDefinition): string {
    return `${this.groupToggleTooltip(group)}: ${this.groupTitle(group)}`;
  }

  /** Indica se todos os itens do grupo (não vazio) foram respondidos. */
  protected isGroupCompleted(group: GroupDefinition): boolean {
    return group.items.length > 0 && this.groupAnsweredCount(group) >= group.items.length;
  }

  /** Resolve o título traduzido do grupo. */
  protected groupTitle(group: GroupDefinition): string {
    return getGroupTitle(group, this.texts());
  }

  /** Resolve a descrição traduzida do grupo. */
  protected groupDescription(group: GroupDefinition): string {
    return getGroupDescription(group, this.texts());
  }

  /** Conta os itens respondidos do grupo. */
  protected groupAnsweredCount(group: GroupDefinition): number {
    return countGroupAnsweredItems(group, this.answers());
  }

  /** Indica se o item usa escala de papéis duplos. */
  protected isDualRole(group: GroupDefinition, item: ItemDefinition): boolean {
    return isDualRoleScaleItem(group, item);
  }

  /** Resolve os rótulos de papéis do item. */
  protected roleLabels(group: GroupDefinition, item: ItemDefinition): ResolvedRolePairLabels {
    return getItemRoleLabels(group, item, this.texts());
  }

  /** Resolve o rótulo traduzido do item. */
  protected itemLabel(item: ItemDefinition): string {
    return getItemLabel(item, this.texts());
  }

  /** Resolve o tooltip traduzido do item. */
  protected itemTooltip(item: ItemDefinition): string {
    return getItemTooltip(item, this.texts());
  }

  /** Obtém a resposta atual de um item, se houver. */
  protected itemAnswer(itemId: string): ItemResponseValue | undefined {
    return getItemAnswer(this.answers(), itemId);
  }
}
