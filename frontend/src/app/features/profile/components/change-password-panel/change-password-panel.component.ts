import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { AccountApiError } from '../../../../core/models';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccountApiService,
  AuthService,
  ChecklistSessionService,
  I18nService,
  UiFeedbackHostService,
} from '../../../../core/services';
import {
  passwordPolicyValidator,
  passwordsDifferValidator,
  passwordsMatchValidator,
} from '../../../../core/utils/auth-password.validators';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/**
 * Painel de alteração de senha autenticada na página `/profile`.
 */
@Component({
  selector: 'app-change-password-panel',
  imports: [ReactiveFormsModule, SchemaTranslatePipe],
  templateUrl: './change-password-panel.component.html',
  styleUrl: './change-password-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordPanelComponent {
  private readonly fb = inject(FormBuilder);
  private readonly accountApi = inject(AccountApiService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);
  private readonly checklistSession = inject(ChecklistSessionService);
  private readonly router = inject(Router);

  /** Contas criadas via provedor externo não possuem senha (sem e-mail não há como defini-la). */
  protected readonly hasPassword = computed(() => this.auth.user()?.hasPassword !== false);
  protected readonly isSubmitting = signal(false);
  protected readonly showCurrentPassword = signal(false);
  protected readonly showNewPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required, Validators.maxLength(100)]],
      newPassword: ['', [Validators.required, passwordPolicyValidator()]],
      confirmPassword: ['', [Validators.required]],
    },
    {
      validators: [
        passwordsDifferValidator('currentPassword', 'newPassword'),
        passwordsMatchValidator('newPassword', 'confirmPassword'),
      ],
    },
  );

  protected toggleCurrentPasswordVisibility(): void {
    this.showCurrentPassword.update((current) => !current);
  }

  protected toggleNewPasswordVisibility(): void {
    this.showNewPassword.update((current) => !current);
  }

  protected toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update((current) => !current);
  }

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.serverError.set(null);
    this.isSubmitting.set(true);
    const raw = this.form.getRawValue();

    this.accountApi
      .changePassword({
        currentPassword: raw.currentPassword,
        newPassword: raw.newPassword,
        confirmPassword: raw.confirmPassword,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.form.reset({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          });
          this.feedback.success(this.i18n.translateProfile('account.changePassword.success'));
          this.checklistSession.clearSessionCaches();
          this.auth.clearSession();
          void this.router.navigate([...APP_ROUTE_COMMANDS.signin], { replaceUrl: true });
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          const message =
            err instanceof AccountApiError
              ? err.message
              : this.i18n.translateProfile('account.changePassword.errorFallback');
          this.serverError.set(message);
          this.feedback.error(message);
        },
      });
  }
}
