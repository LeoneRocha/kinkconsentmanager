import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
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
import { FullViewCategoryNavComponent } from './full-view-category-nav.component';
import { buildGroupSkip, GroupSkip, ItemAnswerChange } from '../../utils/group-skip';

/** Layout vertical de página inteira com todas as categorias expandidas e navegação rápida entre elas. */
@Component({
  selector: 'app-full-view-container',
  imports: [
    MatButtonModule,
    MatTooltipModule,
    CompletionBannerComponent,
    DynamicQuestionItemComponent,
    SkipQuestionLinkComponent,
    ReviewOnVisibleDirective,
    FullViewCategoryNavComponent,
  ],
  templateUrl: './full-view-container.component.html',
  styleUrl: './full-view-container.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FullViewContainerComponent {
  private readonly document = inject(DOCUMENT);

  /** Categorias (grupos) exibidas. */
  readonly groups = input.required<readonly GroupDefinition[]>();
  /** Opções de escala disponíveis para as respostas. */
  readonly scales = input.required<readonly ScaleOption[]>();
  /** Edição do catálogo, repassada a cada pergunta. */
  readonly versionType = input<ChecklistVersionType>(ChecklistVersionType.Minimal);
  /** Textos do botão Pular em grupo; `null` oculta o botão. */
  readonly skipTexts = input<SkipQuestionLinkTexts | null>(null);
  /** Respostas atuais indexadas pelo identificador do item. */
  readonly answers = input.required<Readonly<Record<string, ItemResponseValue>>>();
  /** Textos resolvidos (já traduzidos) usados nos títulos, descrições e rótulos. */
  readonly texts = input.required<ResolvedPreviewTexts>();
  /** Mensagem exibida quando os filtros não retornam itens. */
  readonly noResultsText = input.required<string>();
  /** Rótulo do botão de finalização. */
  readonly finishLabel = input.required<string>();
  /** Título da navegação rápida por categorias. */
  readonly quickNavTitle = input<string>('Categorias');
  /** Placeholder do campo de texto livre ("outro"). */
  readonly otherPlaceholder = input<string>('Descreva brevemente sua preferência...');
  /** Rótulo acessível do botão de leitura em voz alta. */
  readonly readAloudLabel = input<string>('Ouvir leitura deste item');
  /** Texto do selo exibido em itens pré-preenchidos. */
  readonly prefilledLabel = input<string>('');
  /** Rótulo acessível do selo de item pré-preenchido. */
  readonly prefilledAriaLabel = input<string>('');
  /** Rótulo da ação de expandir todas as categorias. */
  readonly expandAllLabel = input<string>('Expandir tudo');
  /** Rótulo da ação de recolher todas as categorias. */
  readonly collapseAllLabel = input<string>('Recolher tudo');
  /** Rótulo da ação de expandir uma categoria. */
  readonly expandCategoryLabel = input<string>('Expandir categoria');
  /** Rótulo da ação de recolher uma categoria. */
  readonly collapseCategoryLabel = input<string>('Recolher categoria');
  /** Define se a navegação rápida por categorias é exibida. */
  readonly showQuickNav = input<boolean>(true);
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

  /** Emite o patch de resposta de um item alterado. */
  readonly answerChange = output<{ itemId: string; patch: Partial<ItemResponseValue> }>();
  /** Emite o lote do Pular em grupo, para uma única atualização do estado. */
  readonly answersChange = output<readonly ItemAnswerChange[]>();
  /** Emite o item cuja leitura em voz alta foi solicitada. */
  readonly readItemAloud = output<ItemDefinition>();
  /** Emite os IDs dos itens pré-preenchidos marcados como revisados. */
  readonly itemsReviewed = output<readonly string[]>();
  /** Emite quando o usuário pede para revisar as respostas. */
  readonly reviewChecklist = output<void>();
  /** Emite quando o usuário finaliza o checklist. */
  readonly finishChecklist = output<void>();

  /** Grupos atualmente recolhidos. */
  protected readonly collapsedGroupIds = signal<ReadonlySet<string>>(new Set());
  /** Visão somente leitura dos grupos recolhidos. */
  readonly collapsedIds = this.collapsedGroupIds.asReadonly();

  /** Indica se todos os grupos estão expandidos. */
  readonly areAllGroupsExpanded = computed<boolean>(() => {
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

  /** Expande o grupo, se necessário, e rola suavemente até ele. */
  jumpToGroup(groupId: string): void {
    if (this.isGroupCollapsed(groupId)) {
      this.collapsedGroupIds.update((prev) => {
        const next = new Set(prev);
        next.delete(groupId);
        return next;
      });
    }

    // Espera o expand renderizar e compensa o sticky (header + categorias + progresso).
    requestAnimationFrame(() => {
      requestAnimationFrame(() => this.scrollGroupIntoView(groupId));
    });
  }

  /** Rola até a seção do grupo compensando a altura do cabeçalho fixo. */
  private scrollGroupIntoView(groupId: string): void {
    const target = this.document.getElementById(this.groupSectionId(groupId));
    if (!target) {
      return;
    }

    const gap = 12;
    const top = window.scrollY + target.getBoundingClientRect().top - this.pinnedBottom() - gap;

    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      return;
    }

    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /**
   * Base do que fica fixo no topo: o bloco da página quando ele está `sticky` (desktop); senão, só o cabeçalho do app.
   * Sem essa distinção o bloco solto, já fora da tela, faria a rolagem passar do grupo.
   */
  private pinnedBottom(): number {
    const block = this.document.querySelector('.checklist-page__sticky-top');
    const pinned =
      block && getComputedStyle(block).position === 'sticky'
        ? block
        : this.document.querySelector('.app-shell__sticky-top');
    return pinned?.getBoundingClientRect().bottom ?? 0;
  }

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

  /** Recolhe todos os grupos se estiverem expandidos; caso contrário, expande todos. */
  toggleAllGroups(): void {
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

  /** Gera o `id` do elemento da seção do grupo, usado na rolagem. */
  protected groupSectionId(groupId: string): string {
    return `checklist-group-${groupId}`;
  }

  /** Repassa a alteração de resposta de um item ao componente pai. */
  protected onItemAnswerChange(itemId: string, patch: Partial<ItemResponseValue>): void {
    this.answerChange.emit({ itemId, patch });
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

  /** Indica se a resposta do item ainda está como `prefilled`. */
  protected isItemPrefilled(itemId: string): boolean {
    return this.itemAnswer(itemId)?.reviewStatus === ChecklistReviewStatusType.Prefilled;
  }

  /** Emite o item como revisado. */
  protected onItemReviewed(itemId: string): void {
    this.itemsReviewed.emit([itemId]);
  }
}
