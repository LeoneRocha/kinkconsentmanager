import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReadAloudButtonComponent } from '../../../../shared/components';

export interface ChecklistHeaderLabels {
  readonly title: string;
  readonly subtitle: string;
}

export const DEFAULT_CHECKLIST_HEADER_LABELS: ChecklistHeaderLabels = {
  title: 'Checklist',
  subtitle: 'Checklist de Limites, Práticas e Consentimento Consensual',
};

/**
 * Checklist header with page title, subtitle, and read-aloud action.
 */
@Component({
  selector: 'app-checklist-header',
  imports: [ReadAloudButtonComponent],
  templateUrl: './checklist-header.component.html',
  styleUrl: './checklist-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistHeaderComponent {
  readonly labels = input<ChecklistHeaderLabels>(DEFAULT_CHECKLIST_HEADER_LABELS);

  protected speechForHeader(): string {
    const labels = this.labels();
    return [labels.title, labels.subtitle]
      .map((part) => part.replace(/\s+/g, ' ').trim())
      .filter((part) => part.length > 0)
      .join('. ');
  }
}
