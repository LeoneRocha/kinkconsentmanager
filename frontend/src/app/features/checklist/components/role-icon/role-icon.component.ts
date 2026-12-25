import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ChecklistIconName } from '../../../../core/models';

/** Ícones que usam a fonte de ícones; os demais têm desenho próprio. */
const FONT_ICONS: Partial<Readonly<Record<ChecklistIconName, string>>> = {
  'single-choice': 'fa-circle-dot',
  'multiple-choice': 'fa-square-check',
  text: 'fa-pen-to-square',
  scale: 'fa-sliders',
  shield: 'fa-shield-halved',
  care: 'fa-hand-holding-heart',
  medical: 'fa-kit-medical',
  mind: 'fa-brain',
  camera: 'fa-camera',
  timer: 'fa-stopwatch',
  'traffic-light': 'fa-traffic-light',
  stop: 'fa-hand',
  agreement: 'fa-handshake',
  privacy: 'fa-user-lock',
  identity: 'fa-id-card',
  link: 'fa-link',
  tools: 'fa-toolbox',
  heart: 'fa-heart',
  massage: 'fa-spa',
  kiss: 'fa-face-kiss-wink-heart',
  feather: 'fa-feather',
  talk: 'fa-comments',
  fire: 'fa-fire',
  bed: 'fa-bed',
  star: 'fa-star',
  dragon: 'fa-dragon',
  magic: 'fa-wand-magic-sparkles',
  handcuffs: 'fa-handcuffs',
  key: 'fa-key',
  blindfold: 'fa-eye-slash',
  theater: 'fa-masks-theater',
  doctor: 'fa-user-doctor',
  school: 'fa-graduation-cap',
  gavel: 'fa-gavel',
  crown: 'fa-crown',
  rules: 'fa-scroll',
  journal: 'fa-book-open',
  paw: 'fa-paw',
  service: 'fa-bell-concierge',
  droplet: 'fa-droplet',
  shower: 'fa-shower',
  eye: 'fa-eye',
  group: 'fa-users',
  crowd: 'fa-people-group',
  anonymous: 'fa-user-secret',
  fist: 'fa-hand-fist',
  lungs: 'fa-lungs',
  wind: 'fa-wind',
  warning: 'fa-triangle-exclamation',
  waves: 'fa-water',
  ice: 'fa-snowflake',
  bolt: 'fa-bolt',
  heat: 'fa-temperature-high',
  shirt: 'fa-shirt',
  shoes: 'fa-shoe-prints',
  gloves: 'fa-mitten',
  mask: 'fa-mask',
  gem: 'fa-gem',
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
