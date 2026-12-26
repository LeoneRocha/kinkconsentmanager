import { countDescriptionLength } from './description-text';

describe('countDescriptionLength', () => {
  // Cenário: mesma tabela de ContactSubmissionRequestValidatorTests (backend).
  // Objetivo: a contagem da tela ser igual à da API.
  it.each([
    ['', 0],
    ['   \r\n\t  ', 0],
    ['  abc  ', 3],
    ['a    b', 6],
    ['a\r\nb', 3],
    ['a\rb', 3],
    ['a\u2028b', 3],
    ['a\u0000\u0007\u0085b', 2],
    ['\uFEFFabc\uFEFF', 3],
    ['**###** [a](https://x.y) ---', 28],
    ['![alt](u)', 9],
    ['&<>"\'', 5],
    ['ação 😈', 7],
  ])('should count %j as %i', (text, expected) => {
    expect(countDescriptionLength(text)).toBe(expected);
  });
});
