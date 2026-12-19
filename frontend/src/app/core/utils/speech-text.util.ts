/**
 * Junta partes de texto (título, corpo, itens) para leitura em voz alta.
 * Normaliza espaços e remove pontos finais de cada parte, unindo com ". ".
 * Quando a parte termina em "?", "!", ":" ou "…", ela é preservada e a junção usa só espaço,
 * evitando ponto duplo (ex.: "?." ou ":.").
 */
export function joinSpeechParts(...parts: Array<string | null | undefined>): string {
  const cleaned = parts
    .map((part) => part?.replace(/\s+/g, ' ').trim().replace(/\.+$/, '') ?? '')
    .filter((part) => part.length > 0);

  return cleaned.reduce((acc, part, index) => {
    if (index === 0) {
      return part;
    }
    return /[?!:…]$/.test(cleaned[index - 1]) ? `${acc} ${part}` : `${acc}. ${part}`;
  }, '');
}
