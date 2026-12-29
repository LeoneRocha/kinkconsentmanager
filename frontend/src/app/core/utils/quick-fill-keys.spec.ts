import { resolveQuickFillKey } from './quick-fill-keys';

describe('resolveQuickFillKey', () => {
  const resolve = (key: string, code = '') => resolveQuickFillKey({ key, code });

  // Cenário: números de 1 a 9, na fileira superior e no teclado numérico.
  // Objetivo: respondem o primeiro papel, na posição do número.
  it.each(['1', '2', '3', '4', '5', '6', '7', '8', '9'])(
    'should map digit %s to the first role',
    (key) => {
      // Arrange
      const position = Number(key) - 1;

      // Act
      const results = [resolve(key, `Digit${key}`), resolve(key, `Numpad${key}`)];

      // Assert
      expect(results).toEqual([
        { kind: 'answer', roleIndex: 0, position },
        { kind: 'answer', roleIndex: 0, position },
      ]);
    },
  );

  // Cenário: letras da fileira QWERTY, com e sem Shift ou Caps Lock.
  // Objetivo: respondem o segundo papel na ordem da escala.
  it.each(['q', 'w', 'e', 'r', 't', 'y'].map((letter, position) => [letter, position] as const))(
    'should map letter %s to the second role',
    (letter, position) => {
      // Arrange
      const expected = { kind: 'answer', roleIndex: 1, position };

      // Act
      const results = [resolve(letter), resolve(letter.toUpperCase())];

      // Assert
      expect(results).toEqual([expected, expected]);
    },
  );

  // Cenário: teclado AZERTY, em que a letra mostrada não está na posição física do QWERTY.
  // Objetivo: vale o caractere; a fileira de números sem Shift vale pela posição.
  it('should follow the shown letter and keep the number row on other layouts', () => {
    // Arrange / Act
    const results = [resolve('a', 'KeyQ'), resolve('w', 'KeyZ'), resolve('&', 'Digit1')];

    // Assert
    expect(results).toEqual([
      null,
      { kind: 'answer', roleIndex: 1, position: 1 },
      { kind: 'answer', roleIndex: 0, position: 0 },
    ]);
  });

  // Cenário: S, com e sem Shift.
  // Objetivo: vira a ação de pular; o assistente ignora fora da Simplificada.
  it.each(['s', 'S'])('should map %s to skip', (key) => {
    // Arrange / Act
    const result = resolve(key);

    // Assert
    expect(result).toEqual({ kind: 'skip' });
  });

  // Cenário: "=" (inclusive quando sai da tecla do zero) e "0".
  // Objetivo: repetir a resposta e limpar.
  it('should recognize the same answer and clear shortcuts', () => {
    // Arrange / Act
    const results = [
      resolve('=', 'Digit0'),
      resolve('=', 'Equal'),
      resolve('0', 'Digit0'),
      resolve('0', 'Numpad0'),
    ];

    // Assert
    expect(results).toEqual([
      { kind: 'same' },
      { kind: 'same' },
      { kind: 'clear' },
      { kind: 'clear' },
    ]);
  });

  // Cenário: teclas sem função no preenchimento.
  // Objetivo: não virar atalho.
  it.each(['a', 'u', 'Enter', 'ArrowDown', ' ', 'Escape'])('should ignore %s', (key) => {
    // Arrange / Act
    const result = resolve(key);

    // Assert
    expect(result).toBeNull();
  });

  // Cenário: teclado numérico com NumLock desligado.
  // Objetivo: as teclas de navegação não respondem nem limpam, apesar do `code` numérico.
  it.each([
    ['ArrowDown', 'Numpad2'],
    ['ArrowUp', 'Numpad8'],
    ['ArrowLeft', 'Numpad4'],
    ['ArrowRight', 'Numpad6'],
    ['End', 'Numpad1'],
    ['Home', 'Numpad7'],
    ['PageDown', 'Numpad3'],
    ['PageUp', 'Numpad9'],
    ['Clear', 'Numpad5'],
    ['Insert', 'Numpad0'],
  ])('should not read %s from %s as a digit', (key, code) => {
    // Arrange / Act
    const result = resolve(key, code);

    // Assert
    expect(result).toBeNull();
  });
});
