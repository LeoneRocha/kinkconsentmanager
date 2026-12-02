import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ResetPasswordWithTemporaryRequest } from '../../../../core/models';
import {
  passwordPolicyValidator,
  passwordsMatchValidator,
} from '../../../../core/utils/auth-password.validators';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Formulário desacoplado de redefinição de senha (e-mail, senha temporária, nova senha e confirmação).
 */
@Component({
  selector: 'app-auth-reset-password-form',
  imports: [ReactiveFormsModule, SchemaTranslatePipe],
  templateUrl: './auth-reset-password-form.component.html',
  styleUrl: './auth-reset-password-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthResetPasswordFormComponent {
  private readonly fb = inject(FormBuilder);

  readonly isLoading = input<boolean>(false);
  readonly errorMessage = input<string | null>(null);
  readonly initialEmail = input<string>('');

  readonly submitted = output<ResetPasswordWithTemporaryRequest>();
  readonly goToForgot = output<void>();
  readonly goToSignIn = output<void>();

  protected readonly showTemporaryPassword = signal<boolean>(false);
  protected readonly showNewPassword = signal<boolean>(false);
  protected readonly showConfirmPassword = signal<boolean>(false);

  protected readonly form = this.fb.nonNullable.group(
    {
      email: ['', [Validators.required, Validators.email]],
      temporaryPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, passwordPolicyValidator()]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatchValidator('newPassword', 'confirmPassword') },
  );

  constructor() {
    effect(() => {
      const initial = this.initialEmail().trim();
      if (initial && !this.form.controls.email.dirty) {
        this.form.controls.email.setValue(initial);
      }
    });
  }

  protected toggleTemporaryPasswordVisibility(): void {
    this.showTemporaryPassword.update((current) => !current);
  }

  protected toggleNewPasswordVisibility(): void {
    this.showNewPassword.update((current) => !current);
  }

  protected toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update((current) => !current);
  }

  protected onSubmit(): void {
    if (this.isLoading()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.submitted.emit({
      email: raw.email.trim(),
      temporaryPassword: raw.temporaryPassword,
      newPassword: raw.newPassword,
      confirmPassword: raw.confirmPassword,
    });
  }

  protected onGoToForgot(): void {
    this.goToForgot.emit();
  }

  protected onGoToSignIn(): void {
    this.goToSignIn.emit();
  }
}
