import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ResendActivationRequest } from '../../../../core/models';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Formulário desacoplado de reenvio do link de ativação de conta (e-mail de cadastro).
 */
@Component({
  selector: 'app-auth-resend-activation-form',
  imports: [ReactiveFormsModule, SchemaTranslatePipe],
  templateUrl: './auth-resend-activation-form.component.html',
  styleUrl: './auth-resend-activation-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthResendActivationFormComponent {
  private readonly fb = inject(FormBuilder);

  readonly isLoading = input<boolean>(false);
  readonly errorMessage = input<string | null>(null);
  readonly successMessage = input<string | null>(null);
  readonly infoMessage = input<string | null>(null);
  readonly initialEmail = input<string>('');

  readonly submitted = output<ResendActivationRequest>();
  readonly goToSignIn = output<void>();

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  constructor() {
    effect(() => {
      const initial = this.initialEmail().trim();
      if (initial && !this.form.controls.email.dirty) {
        this.form.controls.email.setValue(initial);
      }
    });
  }

  protected onSubmit(): void {
    if (this.isLoading()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitted.emit({ email: this.form.getRawValue().email.trim() });
  }

  protected onGoToSignIn(): void {
    this.goToSignIn.emit();
  }
}
