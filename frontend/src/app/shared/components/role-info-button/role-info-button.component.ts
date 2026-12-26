import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { I18nService, UiFeedbackHostService } from '../../../core/services';
import { SilentTooltipDescriptionDirective } from '../../directives/silent-tooltip-description.directive';
import { openRoleExplanation } from './open-role-explanation';
import { roleExplanationLabel } from './role-explanation-label';

/** Botão de informação ao lado do nome de um papel: explica no hover e, ao clicar ou tocar, em um modal. */
@Component({
  selector: 'app-role-info-button',
  imports: [MatTooltipModule, SilentTooltipDescriptionDirective],
  templateUrl: './role-info-button.component.html',
  styleUrl: './role-info-button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleInfoButtonComponent {
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);

  /** Nome do papel, já traduzido. */
  readonly roleName = input.required<string>();
  /** Explicação do papel, já traduzida. */
  readonly explanation = input.required<string>();

  /** Nome acessível e `title`: curtos, sem a explicação. */
  protected readonly label = computed<string>(() => {
    this.i18n.currentLang();
    return roleExplanationLabel(this.i18n, this.roleName());
  });

  /** O clique não chega aos contêineres, para não recolher grupo nem mudar o foco da pergunta. */
  protected onClick(event: MouseEvent): void {
    event.stopPropagation();
    openRoleExplanation(this.feedbackHost, this.roleName(), this.explanation());
  }
}
