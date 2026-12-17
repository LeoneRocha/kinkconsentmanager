import { sanitizeReturnUrl } from './return-url.helper';

describe('sanitizeReturnUrl', () => {
  // Cenário: caminhos internos válidos, com query e fragmento.
  // Objetivo: Garantir que o valor seja devolvido sem alteração (exceto trim).
  it.each(['/profile', '/checklist/fill?x=1#a', '  /dashboard  '])('should accept %s', (value) => {
    expect(sanitizeReturnUrl(value)).toBe(value.trim());
  });

  // Cenário: valores perigosos ou vazios (open redirect, esquema, backslash, controle).
  // Objetivo: Garantir que sejam rejeitados com null.
  it.each([
    '',
    '   ',
    null,
    undefined,
    '//evil.com',
    '/\\evil.com',
    'https://evil.com',
    'javascript:alert(1)',
    'profile',
    '/ok\nX',
  ])('should reject %s', (value) => {
    expect(sanitizeReturnUrl(value)).toBeNull();
  });
});
