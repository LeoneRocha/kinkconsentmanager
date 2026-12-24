import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';

/**
 * Barra de progresso. Com `position`, a parte forte mostra onde a pessoa está e recua ao voltar; o total respondido continua
 * no texto, no tom claro da barra e no valor lido pelo leitor de tela.
 */
@Component({
  selector: 'app-progress-indicator',
  imports: [MatProgressBarModule],
  templateUrl: './progress-indicator.component.html',
  styleUrl: './progress-indicator.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressIndicatorComponent {
  readonly answered = input.required<number>();
  readonly total = input.required<number>();
  readonly percentage = input.required<number>();
  readonly label = input<string>('Progresso');

  /** Posição atual no checklist (0 a 100); sem valor, a barra mostra só o progresso. */
  readonly position = input<number | null>(null);

  protected readonly clampedPercentage = computed<number>(() => {
    const raw = this.percentage();
    if (!Number.isFinite(raw)) {
      return 0;
    }
    return Math.min(100, Math.max(0, raw));
  });

  /** Parte forte da barra: a posição, sem nunca passar do progresso. */
  protected readonly fillPercentage = computed<number | null>(() => {
    const position = this.position();
    return position === null || !Number.isFinite(position)
      ? null
      : Math.min(this.clampedPercentage(), Math.max(0, position));
  });
}
