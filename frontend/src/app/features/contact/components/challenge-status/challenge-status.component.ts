import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  faCircleCheck,
  faCircleExclamation,
  faRotateRight,
  faShieldHalved,
  faSpinner,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { AppIconComponent } from '../../../../shared/components/app-icon';
import { SchemaTranslatePipe } from '../../../../shared/pipes/schema-translate.pipe';
import type { ContactChallengeStatus } from '../../models/contact-challenge.models';

/**
 * Indicador apresentacional (dumb) do estado da verificação automática de segurança (PoW).
 */
@Component({
  selector: 'app-challenge-status',
  imports: [AppIconComponent, SchemaTranslatePipe],
  templateUrl: './challenge-status.component.html',
  styleUrl: './challenge-status.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChallengeStatusComponent {
  readonly status = input.required<ContactChallengeStatus>();
  readonly disabled = input<boolean>(false);

  readonly retry = output<void>();

  protected readonly retryIcon = faRotateRight;

  protected readonly statusIcon = computed<IconDefinition>(() => {
    switch (this.status()) {
      case 'loading':
      case 'solving':
        return faSpinner;
      case 'verified':
        return faCircleCheck;
      case 'error':
        return faCircleExclamation;
      case 'idle':
      default:
        return faShieldHalved;
    }
  });

  protected readonly isBusy = computed<boolean>(() => {
    const current = this.status();
    return current === 'loading' || current === 'solving';
  });

  protected readonly statusMessageKey = computed<string>(() => {
    switch (this.status()) {
      case 'loading':
        return 'contactChallengeLoading';
      case 'solving':
        return 'contactChallengeSolving';
      case 'verified':
        return 'contactChallengeVerified';
      case 'error':
        return 'contactChallengeError';
      case 'idle':
      default:
        return 'contactChallengeIdle';
    }
  });

  protected readonly statusClass = computed<string>(() => `challenge-status--${this.status()}`);

  protected onRetry(): void {
    if (this.disabled()) {
      return;
    }
    this.retry.emit();
  }
}
