import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  getScaleAnswerValue,
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ResolvedRolePairLabels,
  resolveItemScales,
  resolveScaleLabel,
  ScaleField,
  ScaleId,
  ScaleOption,
} from '../../../../core/models';
import { UiFeedbackHostService } from '../../../../core/services';
import {
  resolvePresentedItemScales,
  resolveScalePresentation,
} from '../../../../core/utils/scale-presentation.helper';
import {
  CompletionBannerComponent,
  DynamicQuestionItemComponent,
  RoleInfoButtonComponent,
  SkipQuestionLinkComponent,
  SkipQuestionLinkTexts,
} from '../../../../shared/components';
import { ReviewOnVisibleDirective } from '../../../../shared/directives';
import {
  countGroupAnsweredItems,
  getGroupDescription,
  getGroupTitle,
  getItemAnswer,
  getItemLabel,
  getItemRoleLabels,
  getItemTooltip,
  isDualRoleScaleItem,
} from '../../utils/checklist-view.helpers';
import {
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
  scaleLevelToLegacyKey,
} from '../../../../core/models/enums';
import { buildGroupSkip, GroupSkip, ItemAnswerChange } from '../../utils/group-skip';

/** Visualização clássica inspirada no KinkSheet: blocos agrupados em várias colunas, com divisórias de linha e cabeçalhos de papéis. */
@Component({
  selector: 'app-classic-kink-sheet',
  imports: [
    MatButtonModule,
    MatTooltipModule,
    CompletionBannerComponent,
    DynamicQuestionItemComponent,
    ReviewOnVisibleDirective,
    RoleInfoButtonComponent,
    SkipQuestionLinkComponent,
  ],
  templateUrl: './classic-kink-sheet.component.html',
  styleUrl: './classic-kink-sheet.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassicKinkSheetComponent {
  /** Expõe o enum de tipo de pergunta ao template. */
  protected readonly ChecklistQuestionType = ChecklistQuestionType;

  private readonly feedbackHost = inject(UiFeedbackHostService);

  /** Categorias (grupos) exibidas. */
  readonly groups = input.required<readonly GroupDefinition[]>();
  /** Opções de escala disponíveis para as respostas. */
  readonly scales = input.required<readonly ScaleOption[]>();
  /** Edição do catálogo; a Simplificada mostra três bolinhas e o botão Pular em grupo. */
  readonly versionType = input<ChecklistVersionType>(ChecklistVersionType.Minimal);
  /** Textos do link Pular; `null` oculta o link. */
  readonly skipTexts = input<SkipQuestionLinkTexts | null>(null);
  /** Respostas atuais indexadas pelo identificador do item. */
  readonly answers = input.required<Readonly<Record<string, ItemResponseValue>>>();
  /** Textos resolvidos (já traduzidos) usados nos títulos, descrições e rótulos. */
  readonly texts = input.required<ResolvedPreviewTexts>();
  /** Mensagem exibida quando os filtros não retornam itens. */
  readonly noResultsText = input<string>('Nenhum item encontrado para os filtros aplicados.');
  /** Rótulo do botão de finalização. */
  readonly finishLabel = input<string>('Finalizar e Exportar');
  /** Placeholder do campo de texto livre ("outro"). */
  readonly otherPlaceholder = input<string>('Descreva brevemente sua preferência...');
  /** Rótulo acessível do botão de leitura em voz alta. */
  readonly readAloudLabel = input<string>('Ouvir leitura deste item');
  /** Rótulo da ação de expandir todas as categorias. */
  readonly expandAllLabel = input<string>('Expandir tudo');
  /** Rótulo da ação de recolher todas as categorias. */
  readonly collapseAllLabel = input<string>('Recolher tudo');
  /** Rótulo da ação de expandir uma categoria. */
  readonly expandCategoryLabel = input<string>('Expandir categoria');
  /** Rótulo da ação de recolher uma categoria. */
  readonly collapseCategoryLabel = input<string>('Recolher categoria');
  /** Indica explicitamente se o checklist está completo; `undefined` deixa o cálculo a cargo do componente. */
  readonly isComplete = input<boolean | undefined>(undefined);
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
  /** Texto do selo exibido em itens pré-preenchidos. */
  readonly prefilledLabel = input<string>('');
  /** Rótulo acessível do selo de item pré-preenchido. */
  readonly prefilledAriaLabel = input<string>('');
  /** Dica exibida explicando como marcar ou desmarcar as escalas pelos círculos. */
  readonly classicHint = input<string>(
    'Visualização clássica em blocos por categoria: clique nos círculos para marcar ou desmarcar cada escala.',
  );

  /** Emite o patch de resposta de um item alterado. */
  readonly answerChange = output<{ itemId: string; patch: Partial<ItemResponseValue> }>();
  /** Emite o lote do Pular em grupo, para uma única atualização do estado. */
  readonly answersChange = output<readonly ItemAnswerChange[]>();
  /** Emite o item cuja leitura em voz alta foi solicitada. */
  readonly readItemAloud = output<ItemDefinition>();
  /** Emite os IDs dos itens pré-preenchidos marcados como revisados. */
  readonly itemsReviewed = output<readonly string[]>();
  /** Emite o grupo cuja leitura em voz alta foi solicitada. */
  readonly readGroupAloud = output<GroupDefinition>();
  /** Emite quando o usuário pede para revisar as respostas. */
  readonly reviewChecklist = output<void>();
  /** Emite quando o usuário finaliza o checklist. */
  readonly finishChecklist = output<void>();

  /** Grupos atualmente recolhidos. */
  protected readonly collapsedGroupIds = signal<ReadonlySet<string>>(new Set());

  /** Indica se todos os grupos estão expandidos. */
  protected readonly areAllGroupsExpanded = computed<boolean>(() => {
    const groups = this.groups();
    const collapsed = this.collapsedGroupIds();
    return groups.length > 0 && groups.every((group) => !collapsed.has(group.id));
  });

  /** Indica se o checklist pode ser finalizado (valor explícito ou todos os grupos respondidos). */
  protected readonly isReadyToFinish = computed<boolean>(() => {
    const explicit = this.isComplete();
    if (explicit !== undefined) {
      return explicit;
    }
    const groups = this.groups();
    return (
      groups.length > 0 &&
      groups.every(
        (group) => group.items.length > 0 && this.groupAnsweredCount(group) >= group.items.length,
      )
    );
  });

  /** Rótulo do botão que alterna expandir/recolher tudo. */
  protected readonly toggleAllLabel = computed<string>(() =>
    this.areAllGroupsExpanded() ? this.collapseAllLabel() : this.expandAllLabel(),
  );

  /** Pular em grupo sobre os grupos abertos; `null` fora da Simplificada. */
  protected readonly groupSkip = computed<GroupSkip | null>(() => {
    if (this.versionType() !== ChecklistVersionType.Simplified || this.skipTexts() === null) {
      return null;
    }
    const open = this.groups().filter((group) => !this.isGroupCollapsed(group.id));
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

  /** Abre o popup de informação sem propagar o clique. */
  protected onInfoButtonClick(event: MouseEvent, title: string, description: string): void {
    event.stopPropagation();
    this.openInfoPopup(title, description);
  }

  /** Recolhe todos os grupos se estiverem expandidos; caso contrário, expande todos. */
  protected toggleAllGroups(): void {
    if (this.areAllGroupsExpanded()) {
      this.collapsedGroupIds.set(new Set(this.groups().map((group) => group.id)));
      return;
    }
    this.collapsedGroupIds.set(new Set());
  }

  /** Retorna o tooltip de expandir/recolher conforme o estado do grupo. */
  protected groupToggleTooltip(group: GroupDefinition): string {
    return this.isGroupCollapsed(group.id)
      ? this.expandCategoryLabel()
      : this.collapseCategoryLabel();
  }

  /** Retorna o rótulo acessível do botão de expandir/recolher, com o título do grupo. */
  protected groupToggleAriaLabel(group: GroupDefinition): string {
    return `${this.groupToggleTooltip(group)}: ${this.groupTitle(group)}`;
  }

  /** Exibe um modal informativo com a descrição, ignorando textos vazios. */
  protected openInfoPopup(title: string, description: string): void {
    const trimmed = description.trim();
    if (trimmed.length === 0) {
      return;
    }
    this.feedbackHost.modalAlert({
      title,
      message: trimmed,
      icon: 'fa-solid fa-circle-info',
    });
  }

  /** Botões e Pular da edição atual. */
  protected readonly presentation = computed(() =>
    resolveScalePresentation({
      schemaVersion: '',
      versionType: this.versionType(),
      scales: this.scales(),
      groups: [],
    }),
  );

  /** Retorna as escalas na ordem de exibição, já recortadas aos botões. */
  protected orderedScales(): readonly ScaleOption[] {
    return this.presentation().buttons;
  }

  /** Retorna as escalas aplicáveis ao item, sem o nível de Pular na Simplificada. */
  protected itemScales(item: ItemDefinition): readonly ScaleOption[] {
    return resolvePresentedItemScales(this.presentation(), resolveItemScales(this.scales(), item));
  }

  /** Retorna o valor de resposta associado à escala. */
  protected scaleValue(scale: ScaleOption): ScaleId {
    return getScaleAnswerValue(scale);
  }

  /** Indica se o grupo possui itens de matriz de escala. */
  protected hasScaleItems(group: GroupDefinition): boolean {
    return group.items.some((item) => item.type === ChecklistQuestionType.ScaleMatrix);
  }

  /** Monta o cabeçalho de papéis do grupo a partir do primeiro item de matriz de escala. */
  protected groupRoleHeader(group: GroupDefinition): {
    readonly primary: string;
    readonly secondary?: string;
    readonly primaryTooltip?: string;
    readonly secondaryTooltip?: string;
    readonly isDual: boolean;
  } {
    const firstMatrixItem = group.items.find(
      (item) => item.type === ChecklistQuestionType.ScaleMatrix,
    );
    if (!firstMatrixItem) {
      return { primary: '', isDual: false };
    }
    const labels = getItemRoleLabels(group, firstMatrixItem, this.texts());
    const isDual = group.items.some((item) => isDualRoleScaleItem(group, item));
    return {
      primary: labels.primary,
      secondary: isDual ? labels.secondary : undefined,
      primaryTooltip: labels.primaryTooltip,
      secondaryTooltip: isDual ? labels.secondaryTooltip : undefined,
      isDual,
    };
  }

  /** Seleciona a escala do papel; clicar na escala já ativa a desmarca. */
  protected selectRoleScale(
    itemId: string,
    roleField: 'primaryScale' | 'secondaryScale',
    scaleId: ScaleId,
  ): void {
    const current = this.itemAnswer(itemId);
    const active = roleField === 'primaryScale' ? current?.primaryScale : current?.secondaryScale;
    const nextValue = active === scaleId ? undefined : scaleId;
    this.answerChange.emit({
      itemId,
      patch:
        roleField === 'primaryScale' ? { primaryScale: nextValue } : { secondaryScale: nextValue },
    });
  }

  /** Indica se a escala está selecionada para o papel do item. */
  protected isRoleScaleSelected(
    itemId: string,
    roleField: 'primaryScale' | 'secondaryScale',
    scaleId: ScaleId,
  ): boolean {
    const current = this.itemAnswer(itemId);
    const active = roleField === 'primaryScale' ? current?.primaryScale : current?.secondaryScale;
    return active === scaleId;
  }

  /**
   * Papel com 0 quando o 0 não é bolinha (Simplificada). Mínima e Completa seguem com o botão.
   */
  protected isRoleHiddenNotApplicable(
    item: ItemDefinition,
    roleField: 'primaryScale' | 'secondaryScale',
  ): boolean {
    const current = this.itemAnswer(item.id);
    const active = roleField === 'primaryScale' ? current?.primaryScale : current?.secondaryScale;
    if (active !== ChecklistScaleLevelType.NotApplicable) {
      return false;
    }
    return this.itemScales(item).every(
      (scale) => this.scaleValue(scale) !== ChecklistScaleLevelType.NotApplicable,
    );
  }

  /** Rótulo de "Não se aplica" da edição atual. */
  protected notApplicableLabel(): string {
    return this.scaleLabel(ChecklistScaleLevelType.NotApplicable);
  }

  /** Navega entre as escalas por teclado (setas, Home e End) e seleciona a escala alvo. */
  protected onClassicDotKeydown(
    event: KeyboardEvent,
    item: ItemDefinition,
    roleField: 'primaryScale' | 'secondaryScale',
    currentIndex: number,
  ): void {
    const ordered = this.itemScales(item);
    if (ordered.length === 0) {
      return;
    }

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % ordered.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + ordered.length) % ordered.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = ordered.length - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    const targetScale = ordered[nextIndex];
    if (targetScale) {
      this.selectRoleScale(item.id, roleField, this.scaleValue(targetScale));
    }
  }

  /** Repassa a alteração de resposta de itens complexos ao componente pai. */
  protected onComplexAnswerChange(itemId: string, patch: Partial<ItemResponseValue>): void {
    this.answerChange.emit({ itemId, patch });
  }

  /** Resolve o rótulo traduzido da escala. */
  protected scaleLabel(scale: ScaleOption | ScaleId): string {
    if (typeof scale !== 'number') {
      return resolveScaleLabel(scale, this.texts().scales);
    }
    const legacyKey = scaleLevelToLegacyKey(scale);
    return this.texts().scales[legacyKey] ?? legacyKey;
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

  /** Indica se o item é elegível ao perfil e ainda `prefilled`; só esses entram na revisão por visibilidade. */
  protected isReviewPending(item: ItemDefinition): boolean {
    return (
      item.profileEligible &&
      this.itemAnswer(item.id)?.reviewStatus === ChecklistReviewStatusType.Prefilled
    );
  }

  /** Emite o item como revisado. */
  protected onItemReviewed(itemId: string): void {
    this.itemsReviewed.emit([itemId]);
  }
}
