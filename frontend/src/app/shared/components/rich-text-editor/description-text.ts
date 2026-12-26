// Mesma regra de `ContactPlainText.Normalize` na API: a contagem é o texto normalizado e aparado.
const LINE_BREAKS = /\r\n|\r|\u2028|\u2029/g;
// Controles (exceto quebra de linha e tabulação) e marca de ordem de bytes.
const IGNORED_CHARACTERS = /[^\P{Cc}\n\t]|\uFEFF/gu;

export function countDescriptionLength(text: string): number {
  return text.replace(LINE_BREAKS, '\n').replace(IGNORED_CHARACTERS, '').trim().length;
}
