import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SupportFeedbackUnlockService } from '../../services/support-feedback-unlock.service';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

@Component({
  selector: 'app-support-feedback-gate',
  imports: [FormsModule, SchemaTranslatePipe],
  templateUrl: './support-feedback-gate.component.html',
  styleUrl: './support-feedback-gate.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupportFeedbackGateComponent {
  private readonly unlockService = inject(SupportFeedbackUnlockService);
  private readonly passwordInput = viewChild<ElementRef<HTMLInputElement>>('passwordInput');

  readonly unlocked = output<void>();

  protected readonly password = signal('');
  protected readonly showError = signal(false);

  protected onSubmit(): void {
    const ok = this.unlockService.tryUnlock(this.password());
    this.password.set('');
    if (ok) {
      this.showError.set(false);
      this.unlocked.emit();
      return;
    }
    this.showError.set(true);
    queueMicrotask(() => this.passwordInput()?.nativeElement.focus());
  }
}
