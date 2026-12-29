import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ChecklistIconName, ScaleField, ScaleId } from '../../../../core/models';
import { ChecklistScaleLevelType } from '../../../../core/models/enums';
import { SilentTooltipDescriptionDirective } from '../../../../shared/directives/silent-tooltip-description.directive';
import { RoleIconComponent } from '../role-icon';

/** Opção da escala, já traduzida. */
export interface QuickFillScaleOptionModel {
  readonly value: ScaleId;
  readonly label: string;
  readonly icon: string;
  readonly color: string;
  readonly contrastColor: string;
}

/** Um lado da pergunta, com a resposta atual e as teclas que o respondem. */
export interface QuickFillRoleModel {
  readonly field: ScaleField;
  readonly label: string;
  readonly phrase?: string;
  readonly tooltip?: string;
  /** Nome acessível curto do botão que explica o papel. */
  readonly infoLabel?: string;
  readonly icon: ChecklistIconName;
  /** Tecla de cada opção, na ordem da escala. */
  readonly keys: readonly string[];
  /** Escala marcada; o 0 é válido, ausência é `undefined`. */
  readonly selected?: ScaleId;
  readonly answerLabel?: string;
}

/** Textos fixos dos lados e dos botões. */
export interface QuickFillScalePanelsTexts {
  readonly answered: string;
  readonly pending: string;
  readonly change: string;
  readonly answer: string;
  readonly same: string;
  readonly clear: string;
  readonly clearTitle: string;
}

/** Modelo único apresentado pelo componente. */
export interface QuickFillScalePanelsModel {
  readonly idPrefix: string;
  readonly questionLabel: string;
  readonly scales: readonly QuickFillScaleOptionModel[];
  readonly roles: readonly QuickFillRoleModel[];
  /** Lado em destaque, o único aberto no celular. */
  readonly activeRole: number;
  /** Mostra o botão de usar a mesma resposta nos dois lados. */
  readonly sameAnswerEnabled: boolean;
  readonly texts: QuickFillScalePanelsTexts;
  /** Três respostas numa linha (Não, Talvez, Sim), na Simplificada. */
  readonly trio: boolean;
}

/** Escolha de uma escala num dos lados. */
export interface QuickFillScaleChoice {
  readonly roleIndex: number;
  readonly value: ScaleId;
}

const ROLE_ATTRIBUTE = 'data-role-index';

/** Indica se o elemento, ou um ancestral até a raiz do componente, está fora da tela por `display: none`. */
function isHidden(element: Element, root: Element): boolean {
  for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') {
      return true;
    }
  }
  return false;
}

/** Os lados ("Dar" e "Receber") de uma pergunta de escala do Preenchimento Rápido; só apresentação. */
@Component({
  selector: 'app-quick-fill-scale-panels',
  imports: [MatTooltipModule, RoleIconComponent, SilentTooltipDescriptionDirective],
  templateUrl: './quick-fill-scale-panels.component.html',
  styleUrl: './quick-fill-scale-panels.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickFillScalePanelsComponent {
  /** Lados, escalas e textos já traduzidos. */
  readonly model = input.required<QuickFillScalePanelsModel>();

  /** Emite a escala escolhida num lado. */
  readonly scaleChosen = output<QuickFillScaleChoice>();
  /** Emite o pedido de limpar todos os lados. */
  readonly cleared = output<void>();
  /** Emite o pedido de usar a mesma resposta nos dois lados. */
  readonly sameRequested = output<void>();
  /** Emite o lado que a pessoa tocou, focou ou pediu para abrir. */
  readonly activeRoleChange = output<number>();
  /** Emite o pedido de exibir a legenda explicativa do papel ao clicar no ícone. */
  readonly roleInfoRequested = output<QuickFillRoleModel>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Com dois lados há lado recolhível e, se ligado, botão de repetir. */
  protected readonly isDual = computed<boolean>(() => this.model().roles.length > 1);

  /**
   * Papel com 0 quando o 0 não é botão (Simplificada). O texto "Não se aplica" fica junto ao papel.
   */
  protected isHiddenNotApplicable(role: QuickFillRoleModel): boolean {
    if (role.selected !== ChecklistScaleLevelType.NotApplicable) {
      return false;
    }
    return this.model().scales.every(
      (scale) => scale.value !== ChecklistScaleLevelType.NotApplicable,
    );
  }

  constructor() {
    afterRenderEffect(() => {
      this.model();
      this.moveFocusOutOfHiddenSide();
    });
  }

  /** Foco num lado muda o destaque; os botões de abrir e de legenda têm ação própria. */
  protected onPanelFocus(event: FocusEvent, roleIndex: number): void {
    if (
      event.target instanceof HTMLElement &&
      event.target.dataset['expand'] === undefined &&
      event.target.dataset['roleInfo'] === undefined
    ) {
      this.activate(roleIndex);
    }
  }

  /** Toque fora dos botões do lado muda o destaque (os botões têm ação própria). */
  protected onPanelClick(event: MouseEvent, roleIndex: number): void {
    if (event.target instanceof Element && !event.target.closest('button')) {
      this.activate(roleIndex);
    }
  }

  /** Abre o lado pedido. */
  protected activate(roleIndex: number): void {
    if (this.model().activeRole !== roleIndex) {
      this.activeRoleChange.emit(roleIndex);
    }
  }

  /** `Enter` ou `Espaço` mantido pressionado não pode agir nas perguntas seguintes. */
  protected onActivationKeydown(event: KeyboardEvent): void {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
    }
  }

  /** Se o foco ficou num elemento que a tela escondeu, leva-o às escalas do lado aberto. */
  private moveFocusOutOfHiddenSide(): void {
    const root = this.host.nativeElement;
    const focused = root.ownerDocument.activeElement;
    if (!focused || !root.contains(focused) || !isHidden(focused, root)) {
      return;
    }
    const panel = root.querySelector(`[${ROLE_ATTRIBUTE}="${this.model().activeRole}"]`);
    const target =
      panel?.querySelector<HTMLElement>('.qf-scales__scale[aria-pressed="true"]') ??
      panel?.querySelector<HTMLElement>('.qf-scales__scale');
    target?.focus({ preventScroll: true });
  }
}
