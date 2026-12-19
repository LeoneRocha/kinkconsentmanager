import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RegisterRequest } from '../../../../core/models';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService } from '../../../../core/services/i18n.service';
import { TERMS_ACCEPTANCE_CONFIG } from '../../../../core/services/terms-acceptance.config';
import {
  passwordPolicyValidator,
  passwordsMatchValidator,
} from '../../../../core/utils/auth-password.validators';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

const LOGIN_PATTERN = /^[a-zA-Z0-9._-]{3,50}$/;

/**
 * Formulário desacoplado de cadastro (login, e-mail, senha e confirmação) com link para login.
 */
@Component({
  selector: 'app-auth-register-form',
  imports: [ReactiveFormsModule, RouterLink, SchemaTranslatePipe],
  templateUrl: './auth-register-form.component.html',
  styleUrl: './auth-register-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthRegisterFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly termsConfig = inject(TERMS_ACCEPTANCE_CONFIG);
  private readonly i18n = inject(I18nService);

  readonly isLoading = input<boolean>(false);
  readonly errorMessage = input<string | null>(null);

  readonly submitted = output<RegisterRequest>();
  readonly switchToLogin = output<void>();
  readonly backRequested = output<void>();
  readonly readTermsRequested = output<void>();

  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;
  protected readonly termsEnabled = this.termsConfig.enabled;
  protected readonly showPassword = signal<boolean>(false);
  protected readonly showConfirmPassword = signal<boolean>(false);

  protected readonly form = this.fb.nonNullable.group(
    {
      login: ['', [Validators.required, Validators.pattern(LOGIN_PATTERN)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, passwordPolicyValidator()]],
      confirmPassword: ['', [Validators.required]],
      acceptTerms: [false, this.termsEnabled ? [Validators.requiredTrue] : []],
    },
    { validators: passwordsMatchValidator() },
  );

  protected togglePasswordVisibility(): void {
    this.showPassword.update((current) => !current);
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
      login: raw.login.trim(),
      email: raw.email.trim(),
      password: raw.password,
      confirmPassword: raw.confirmPassword,
      acceptTerms: this.termsEnabled ? raw.acceptTerms : false,
      ...(this.termsEnabled && this.termsConfig.currentVersion
        ? { termsVersion: this.termsConfig.currentVersion }
        : {}),
      ...(this.termsEnabled ? { termsLanguage: this.i18n.currentLang() } : {}),
    });
  }

  protected onReadTerms(): void {
    this.readTermsRequested.emit();
  }

  protected onSwitchToLogin(): void {
    this.switchToLogin.emit();
  }

  protected onBack(): void {
    this.backRequested.emit();
  }
}
