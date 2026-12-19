import { joinSpeechParts } from './speech-text.util';

describe('joinSpeechParts', () => {
  // Cenário: partes que já terminam em ponto final.
  // Objetivo: nunca gerar ponto duplo na leitura em voz alta.
  it('should not produce double periods when parts already end with a period', () => {
    const result = joinSpeechParts('Title.', 'Body...', 'Item');

    expect(result).toBe('Title. Body. Item');
    expect(result).not.toContain('..');
  });

  // Cenário: partes terminadas em "?" e "!".
  // Objetivo: preservar a pontuação e não acrescentar ponto depois dela.
  it('should keep question and exclamation marks at the end of a sentence', () => {
    const result = joinSpeechParts('Ready?', 'Yes!', 'Done.');

    expect(result).toBe('Ready? Yes! Done');
  });

  // Cenário: partes terminadas em ":" e "…", como as introduções de lista da Privacidade.
  // Objetivo: não acrescentar ponto depois desses sinais.
  it('should not add a period after a colon or an ellipsis', () => {
    const result = joinSpeechParts('We use:', 'Wait…', 'Done.');

    expect(result).toBe('We use: Wait… Done');
  });

  // Cenário: partes vazias, nulas e com espaços repetidos.
  // Objetivo: descartar vazias e normalizar espaços.
  it('should skip empty parts and normalize whitespace', () => {
    const result = joinSpeechParts('  A   b ', null, undefined, '   ', 'C');

    expect(result).toBe('A b. C');
  });
});
