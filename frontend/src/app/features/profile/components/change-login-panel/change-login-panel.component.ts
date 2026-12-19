import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { take } from 'rxjs';
import { AccountApiError } from '../../../../core/models';
import {
  AccountApiService,
  AuthService,
  I18nService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/** Mesmas regras do backend (`ChangeLoginRequestValidator`). */
export const CHANGE_LOGIN_PATTERN = /^[a-zA-Z0-9._-]+$/;
export const CHANGE_LOGIN_MIN_LENGTH = 3;
export const CHANGE_LOGIN_MAX_LENGTH = 50;

function trimmedLoginValidator(): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const value = (control.value ?? '').trim();
    if (!value) {
      return null;
    }
    const valid =
      value.length >= CHANGE_LOGIN_MIN_LENGTH &&
      value.length <= CHANGE_LOGIN_MAX_LENGTH &&
      CHANGE_LOGIN_PATTERN.test(value);
    return valid ? null : { loginFormat: true };
  };
}

/**
 * Painel de alteração do login (nome de usuário) — útil para contas criadas com login gerado (`user_xxxxxxxx`).
 */
@Component({
  selector: 'app-change-login-panel',
  imports: [ReactiveFormsModule, SchemaTranslatePipe],
  templateUrl: './change-login-panel.component.html',
  styleUrl: '../change-password-panel/change-password-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangeLoginPanelComponent {
  private readonly fb = inject(FormBuilder);
  private readonly accountApi = inject(AccountApiService);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currentUser = this.auth.user;
  protected readonly isSubmitting = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    login: ['', [Validators.required, trimmedLoginValidator()]],
  });

  constructor() {
    effect(() => {
      const login = this.currentUser()?.login ?? '';
      if (!this.form.controls.login.dirty) {
        this.form.controls.login.setValue(login);
      }
    });
  }

  protected isUnchanged(): boolean {
    return this.form.controls.login.value.trim() === (this.currentUser()?.login ?? '');
  }

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    if (this.form.invalid || this.isUnchanged()) {
      this.form.markAllAsTouched();
      return;
    }

    this.serverError.set(null);
    this.isSubmitting.set(true);
    const login = this.form.controls.login.value.trim();

    this.accountApi
      .changeLogin({ login })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (user) => {
          this.isSubmitting.set(false);
          this.form.reset({ login: user.login });
          this.feedback.success(
            this.i18n.translateProfile('account.changeLogin.success', { login: user.login }),
          );
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          const message =
            err instanceof AccountApiError
              ? err.message
              : this.i18n.translateProfile('account.changeLogin.errorFallback');
          this.serverError.set(message);
          this.feedback.error(message);
        },
      });
  }
}
