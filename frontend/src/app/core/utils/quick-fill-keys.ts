/** Teclas que respondem o primeiro papel, na ordem da escala. */
export const QUICK_FILL_PRIMARY_KEYS: readonly string[] = ['1', '2', '3', '4', '5', '6'];

/** Teclas que respondem o segundo papel: a fileira de letras logo abaixo dos números. */
export const QUICK_FILL_SECONDARY_KEYS: readonly string[] = ['Q', 'W', 'E', 'R', 'T', 'Y'];

/** Atalho reconhecido pelo Preenchimento Rápido; a posição é zero-based. */
export type QuickFillKeyAction =
  | { readonly kind: 'answer'; readonly roleIndex: 0 | 1; readonly position: number }
  | { readonly kind: 'same' }
  | { readonly kind: 'clear' }
  | { readonly kind: 'skip' };

const SAME_ANSWER_KEY = '=';
const CLEAR_KEY = '0';
const SKIP_KEY = 'S';
const DIGIT_CODE = /^(?:Digit|Numpad)(\d)$/;

/**
 * Teclas do teclado numérico com NumLock desligado (navegação e `Insert`, no lugar do 0): não são dígitos, apesar do
 * `code`.
 */
const NUMPAD_NAVIGATION_KEYS: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Clear',
  'Insert',
]);

/** Dígito da tecla: pelo caractere ou, se o layout não o produzir, pela posição na fileira ou no teclado numérico. */
function resolveDigit(key: string, code: string): string | null {
  if (key.length === 1 && key >= '0' && key <= '9') {
    return key;
  }
  if (NUMPAD_NAVIGATION_KEYS.has(key)) {
    return null;
  }
  return DIGIT_CODE.exec(code)?.[1] ?? null;
}

/**
 * Converte a tecla em atalho; `null` se não for um. As letras valem pelo caractere mostrado (nunca pela posição
 * física), e `=` e as letras são testados antes dos dígitos, pois em alguns layouts saem de teclas numéricas.
 */
export function resolveQuickFillKey(
  event: Pick<KeyboardEvent, 'key' | 'code'>,
): QuickFillKeyAction | null {
  if (event.key === SAME_ANSWER_KEY) {
    return { kind: 'same' };
  }

  if (event.key.toUpperCase() === SKIP_KEY) {
    return { kind: 'skip' };
  }

  const letter = QUICK_FILL_SECONDARY_KEYS.indexOf(event.key.toUpperCase());
  if (letter >= 0) {
    return { kind: 'answer', roleIndex: 1, position: letter };
  }

  const digit = resolveDigit(event.key, event.code);
  if (digit === null) {
    return null;
  }
  return digit === CLEAR_KEY
    ? { kind: 'clear' }
    : { kind: 'answer', roleIndex: 0, position: Number(digit) - 1 };
}
