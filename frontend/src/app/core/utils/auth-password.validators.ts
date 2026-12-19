import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 100;
/** Mesma lista de símbolos do `PasswordValidator` do backend; ponto e sublinhado são recusados. */
const PASSWORD_SYMBOL_PATTERN = /[!@#$%^&*()+\-=[\]{}|;':",<>?/]/;
const PASSWORD_FORBIDDEN_PATTERN = /[._]/;

/**
 * Valida a política de senha (8–100 caracteres, maiúscula, minúscula, dígito, símbolo, sem espaços, ponto ou sublinhado).
 * Campos vazios são ignorados (use `Validators.required` em conjunto).
 */
export function passwordPolicyValidator(): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const value = control.value ?? '';
    if (!value) {
      return null;
    }

    const validLength = value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH;
    const hasUpper = /[A-Z]/.test(value);
    const hasLower = /[a-z]/.test(value);
    const hasDigit = /\d/.test(value);
    const hasSpecial = PASSWORD_SYMBOL_PATTERN.test(value);
    const hasNoForbiddenSymbols = !PASSWORD_FORBIDDEN_PATTERN.test(value);
    const hasNoSpaces = !/\s/.test(value);

    return validLength &&
      hasUpper &&
      hasLower &&
      hasDigit &&
      hasSpecial &&
      hasNoSpaces &&
      hasNoForbiddenSymbols
      ? null
      : { passwordPolicy: true };
  };
}

/**
 * Valida que o campo de confirmação coincide com o campo de senha dentro do mesmo `FormGroup`.
 */
export function passwordsMatchValidator(
  passwordKey: string = 'password',
  confirmKey: string = 'confirmPassword',
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const password = group.get(passwordKey)?.value as string | undefined;
    const confirmPassword = group.get(confirmKey)?.value as string | undefined;
    if (!confirmPassword) {
      return null;
    }
    return password === confirmPassword ? null : { passwordMismatch: true };
  };
}

/**
 * Valida que a nova senha é diferente da senha atual dentro do mesmo `FormGroup`.
 */
export function passwordsDifferValidator(
  currentKey: string = 'currentPassword',
  nextKey: string = 'newPassword',
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const currentPassword = group.get(currentKey)?.value as string | undefined;
    const newPassword = group.get(nextKey)?.value as string | undefined;
    if (!currentPassword || !newPassword) {
      return null;
    }
    return currentPassword === newPassword ? { sameAsCurrentPassword: true } : null;
  };
}
