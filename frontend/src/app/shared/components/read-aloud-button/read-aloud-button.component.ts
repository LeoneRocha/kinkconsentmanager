import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AccessibilityService } from '../../../core/services/accessibility.service';
import { I18nService } from '../../../core/services/i18n.service';

/**
 * Circular speaker control that reads the provided text via Web Speech (force=true).
 * Only rendered when the user enables “Ícones de leitura” in accessibility settings.
 */
@Component({
  selector: 'app-read-aloud-button',
  imports: [MatTooltipModule],
  templateUrl: './read-aloud-button.component.html',
  styleUrl: './read-aloud-button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReadAloudButtonComponent {
  private readonly accessibility = inject(AccessibilityService);
  private readonly i18n = inject(I18nService);

  /** Plain text to speak (already resolved translations). */
  readonly text = input.required<string>();
  /** Optional override for accessible label; defaults to accessibilityReadAloudItem. */
  readonly label = input<string>('');
  readonly testId = input<string | null>(null);

  protected readonly iconsEnabled = this.accessibility.readAloudIconsEnabled;

  protected readonly effectiveLabel = computed<string>(() => {
    const custom = this.label().trim();
    if (custom.length > 0) {
      return custom;
    }
    return this.i18n.translateUi('accessibilityReadAloudItem') || 'Ouvir leitura deste item';
  });

  protected onRead(): void {
    const payload = this.text().trim();
    if (payload.length === 0) {
      return;
    }
    this.accessibility.speak(payload, { force: true });
  }
}
