import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ChecklistIconName } from '../../../../core/models';

/** Ícones que usam a fonte de ícones; os demais têm desenho próprio. */
const FONT_ICONS: Partial<Readonly<Record<ChecklistIconName, string>>> = {
  shield: 'fa-shield-halved',
  care: 'fa-hand-holding-heart',
  medical: 'fa-kit-medical',
  mind: 'fa-brain',
  link: 'fa-link',
  tools: 'fa-toolbox',
  camera: 'fa-camera',
  timer: 'fa-stopwatch',
  eye: 'fa-eye',
};

/** Ícone decorativo de um papel, grupo ou pergunta do checklist, sem fundo; usa a cor do texto e escala com a fonte. */
@Component({
  selector: 'app-role-icon',
  templateUrl: './role-icon.component.html',
  styleUrl: './role-icon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleIconComponent {
  readonly name = input.required<ChecklistIconName>();

  /** Classe da fonte de ícones; `undefined` quando o ícone tem desenho próprio. */
  protected readonly fontIcon = computed<string | undefined>(() => FONT_ICONS[this.name()]);
}
