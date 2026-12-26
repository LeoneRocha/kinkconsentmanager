import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { UiFeedbackHostService } from '../../../core/services';
import { openRoleExplanation } from './open-role-explanation';

/** Botão de informação ao lado do nome de um papel: explica no hover e, ao clicar ou tocar, em um modal. */
@Component({
  selector: 'app-role-info-button',
  imports: [MatTooltipModule],
  templateUrl: './role-info-button.component.html',
  styleUrl: './role-info-button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleInfoButtonComponent {
  private readonly feedbackHost = inject(UiFeedbackHostService);

  /** Nome do papel, já traduzido. */
  readonly roleName = input.required<string>();
  /** Explicação do papel, já traduzida. */
  readonly explanation = input.required<string>();

  /** O clique não chega aos contêineres, para não recolher grupo nem mudar o foco da pergunta. */
  protected onClick(event: MouseEvent): void {
    event.stopPropagation();
    openRoleExplanation(this.feedbackHost, this.roleName(), this.explanation());
  }
}
