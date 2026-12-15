import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  GroupDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ScaleOption,
} from '../../../../core/models';
import { LegendBarComponent, ProgressIndicatorComponent } from '../../../../shared/components';
import {
  countGroupAnsweredItems,
  getGroupTitle,
  isGroupFilled,
} from '../../utils/checklist-view.helpers';
import type { ChecklistStepperLabels } from './checklist-stepper.component';

/** Cartão de apresentação com progresso, trilha circular de passos e legenda de escala para a navegação do stepper. */
@Component({
  selector: 'app-checklist-step-rail',
  imports: [LegendBarComponent, ProgressIndicatorComponent],
  templateUrl: './checklist-step-rail.component.html',
  styleUrl: './checklist-step-rail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistStepRailComponent {
  /** Categorias que formam os passos da trilha. */
  readonly groups = input.required<readonly GroupDefinition[]>();
  /** Opções de escala exibidas na legenda. */
  readonly scales = input.required<readonly ScaleOption[]>();
  /** Respostas atuais indexadas pelo identificador do item. */
  readonly answers = input.required<Readonly<Record<string, ItemResponseValue>>>();
  /** Índice do passo ativo (o último índice é a revisão). */
  readonly activeStep = input.required<number>();
  /** Textos resolvidos (já traduzidos) usados nos títulos e rótulos. */
  readonly texts = input.required<ResolvedPreviewTexts>();
  /** Rótulos do stepper. */
  readonly labels = input.required<ChecklistStepperLabels>();
  /** Identificadores dos passos marcados como inválidos. */
  readonly invalidStepIds = input<ReadonlySet<string>>(new Set());
  /** Total de itens respondidos. */
  readonly answeredCount = input<number>(0);
  /** Total de itens do checklist. */
  readonly totalCount = input<number>(0);
  /** Percentual de progresso (0 a 100). */
  readonly progressPercentage = input<number>(0);
  /** Rótulo do indicador de progresso. */
  readonly progressLabel = input<string>('Progresso');
  /** Define se o indicador de progresso é exibido. */
  readonly showProgress = input<boolean>(true);
  /** Define se a legenda de escala é exibida. */
  readonly showLegend = input<boolean>(true);
  /** Renderiza o cartão sem moldura própria quando embutido em outro contêiner. */
  readonly embedded = input<boolean>(false);

  /** Emite o índice do passo escolhido na trilha. */
  readonly stepSelect = output<number>();
  /** Emite quando o usuário escolhe o passo de revisão. */
  readonly reviewSelect = output<void>();

  /** Total de passos, incluindo a revisão (0 quando não há grupos). */
  protected readonly totalSteps = computed<number>(() => {
    const count = this.groups().length;
    return count > 0 ? count + 1 : 0;
  });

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

  /** Indica se todos os grupos estão completamente respondidos. */
  protected readonly areAllGroupsCompleted = computed<boolean>(
    () => this.groups().length > 0 && this.groups().every((group) => this.isGroupCompleted(group)),
  );

  /** Calcula o estado visual do passo: concluído, inválido, ativo ou pendente. */
  protected stepState(
    group: GroupDefinition,
    index: number,
  ): 'done' | 'invalid' | 'active' | 'pending' {
    if (this.isGroupCompleted(group)) {
      return 'done';
    }
    if (this.invalidStepIds().has(group.id)) {
      return 'invalid';
    }
    if (this.safeStep() === index) {
      return 'active';
    }
    return 'pending';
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
      const group = groups[i];
      const passes =
        i === currentStep
          ? group.items.length > 0 && isGroupFilled(group, this.answers())
          : this.isGroupCompleted(group);
      if (!passes) {
        return false;
      }
    }
    return true;
  }

  /** Indica se todos os itens do grupo (não vazio) foram respondidos. */
  protected isGroupCompleted(group: GroupDefinition): boolean {
    return group.items.length > 0 && this.groupAnsweredCount(group) >= group.items.length;
  }

  /** Resolve o título traduzido do grupo. */
  protected groupTitle(group: GroupDefinition): string {
    return getGroupTitle(group, this.texts());
  }

  /** Conta os itens respondidos do grupo. */
  protected groupAnsweredCount(group: GroupDefinition): number {
    return countGroupAnsweredItems(group, this.answers());
  }
}
