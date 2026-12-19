import { FormControl } from '@angular/forms';
import { passwordPolicyValidator } from './auth-password.validators';

describe('passwordPolicyValidator', () => {
  // Cenário: Senhas com símbolos aceitos, símbolos recusados e sem símbolo.
  // Objetivo: Aplicar a mesma política do PasswordValidator do backend.
  it.each([
    ['Abcdef1!', true],
    ['Abcdef1-', true],
    ['', true],
    ['Abcdef1!.', false],
    ['Abcdef1!_', false],
    ['Abcdef1.', false],
    ['Abcdef1~', false],
    ['Abcdef12', false],
    ['Abcdef 1!', false],
  ])('should validate "%s" as %s', (value, isValid) => {
    const control = new FormControl(value, { nonNullable: true });

    const errors = passwordPolicyValidator()(control);

    expect(errors).toEqual(isValid ? null : { passwordPolicy: true });
  });
});
