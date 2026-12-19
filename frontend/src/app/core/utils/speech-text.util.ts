/** Remove os pontos finais em tempo linear (evita regex `\.+$`, quadrática com backtracking). */
function stripTrailingDots(text: string): string {
  let end = text.length;
  while (end > 0 && text[end - 1] === '.') {
    end--;
  }
  return text.slice(0, end);
}

/**
 * Junta partes de texto (título, corpo, itens) para leitura em voz alta.
 * Normaliza espaços e remove pontos finais de cada parte, unindo com ". ".
 * Quando a parte termina em "?", "!", ":" ou "…", ela é preservada e a junção usa só espaço,
 * evitando ponto duplo (ex.: "?." ou ":.").
 */
export function joinSpeechParts(...parts: Array<string | null | undefined>): string {
  const cleaned = parts
    .map((part) => stripTrailingDots(part?.replace(/\s+/g, ' ').trim() ?? ''))
    .filter((part) => part.length > 0);

  return cleaned.reduce((acc, part, index) => {
    if (index === 0) {
      return part;
    }
    return /[?!:…]$/.test(cleaned[index - 1]) ? `${acc} ${part}` : `${acc}. ${part}`;
  }, '');
}
