import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import {
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ResolvedRolePairLabels,
  ScaleOption,
} from '../../../../core/models';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { DynamicQuestionItemComponent } from '../../../../shared/components';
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

/** Apresentação guiada em acordeão, categoria por categoria, dos itens do checklist. */
@Component({
  selector: 'app-category-accordion',
  imports: [MatExpansionModule, MatButtonModule, DynamicQuestionItemComponent],
  templateUrl: './category-accordion.component.html',
  styleUrl: './category-accordion.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryAccordionComponent {
  /** Categorias (grupos) exibidas como painéis do acordeão. */
  readonly groups = input.required<readonly GroupDefinition[]>();
  /** Opções de escala disponíveis para as respostas. */
  readonly scales = input.required<readonly ScaleOption[]>();
  /** Edição do catálogo, repassada a cada pergunta. */
  readonly versionType = input<ChecklistVersionType>(ChecklistVersionType.Minimal);
  /** Respostas atuais indexadas pelo identificador do item. */
  readonly answers = input.required<Readonly<Record<string, ItemResponseValue>>>();
  /** Índice do painel atualmente aberto. */
  readonly activeIndex = input.required<number>();
  /** Textos resolvidos (já traduzidos) usados nos títulos, descrições e rótulos. */
  readonly texts = input.required<ResolvedPreviewTexts>();
  /** Rótulo do botão que avança para a próxima categoria. */
  readonly nextCategoryLabel = input<string>('Próxima Categoria');
  /** Rótulo do botão de finalização na última categoria. */
  readonly finishLabel = input<string>('Finalizar e Exportar');
  /** Placeholder do campo de texto livre ("outro"). */
  readonly otherPlaceholder = input<string>('Descreva brevemente sua preferência...');
  /** Mensagem exibida quando os filtros não retornam itens. */
  readonly noResultsText = input<string>('Nenhum item encontrado para os filtros aplicados.');
  /** Rótulo acessível do botão de leitura em voz alta. */
  readonly readAloudLabel = input<string>('Ouvir leitura deste item');
  /** Texto do selo exibido em itens pré-preenchidos. */
  readonly prefilledLabel = input<string>('');
  /** Rótulo acessível do selo de item pré-preenchido. */
  readonly prefilledAriaLabel = input<string>('');
  /** Indica explicitamente se o checklist está completo; `undefined` deixa o cálculo a cargo do componente. */
  readonly isComplete = input<boolean | undefined>(undefined);

  /** Emite o índice do painel aberto quando o usuário troca de categoria. */
  readonly activeIndexChange = output<number>();
  /** Emite o patch de resposta de um item alterado. */
  readonly answerChange = output<{ itemId: string; patch: Partial<ItemResponseValue> }>();
  /** Emite o item cuja leitura em voz alta foi solicitada. */
  readonly readItemAloud = output<ItemDefinition>();
  /** Emite o grupo cuja leitura em voz alta foi solicitada. */
  readonly readGroupAloud = output<GroupDefinition>();
  /** Emite quando o usuário pede para avançar à próxima categoria. */
  readonly nextCategory = output<void>();
  /** Emite quando o usuário finaliza o checklist. */
  readonly finishChecklist = output<void>();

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

  /** Propaga a troca do painel aberto quando o valor recebido é numérico. */
  protected onAccordionValueChange(value: number): void {
    if (typeof value === 'number') {
      this.activeIndexChange.emit(value);
    }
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

  /** Indica se todos os itens do grupo (não vazio) foram respondidos. */
  protected isGroupCompleted(group: GroupDefinition): boolean {
    return group.items.length > 0 && this.groupAnsweredCount(group) >= group.items.length;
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
