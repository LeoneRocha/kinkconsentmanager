import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ForgotPasswordRequest } from '../../../../core/models';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Formulário desacoplado de recuperação de senha (e-mail de acesso) com atalhos para login e reset.
 */
@Component({
  selector: 'app-auth-forgot-password-form',
  imports: [ReactiveFormsModule, SchemaTranslatePipe],
  templateUrl: './auth-forgot-password-form.component.html',
  styleUrl: './auth-forgot-password-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthForgotPasswordFormComponent {
  private readonly fb = inject(FormBuilder);

  readonly isLoading = input<boolean>(false);
  readonly errorMessage = input<string | null>(null);
  readonly successMessage = input<string | null>(null);
  /** Segundos restantes do cooldown pós-envio (0 = pode reenviar). */
  readonly cooldownRemainingSeconds = input<number>(0);

  readonly submitted = output<ForgotPasswordRequest>();
  readonly backRequested = output<void>();
  readonly goToSignIn = output<void>();
  readonly goToReset = output<void>();

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected onSubmit(): void {
    if (this.isLoading() || this.cooldownRemainingSeconds() > 0) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitted.emit({ email: this.form.getRawValue().email.trim() });
  }

  protected onBack(): void {
    this.backRequested.emit();
  }

  protected onGoToSignIn(): void {
    this.goToSignIn.emit();
  }

  protected onGoToReset(): void {
    this.goToReset.emit();
  }
}
