/**
 * Junta título, corpo e itens de uma seção de página informativa para TTS.
 */
export function joinInfoSpeechParts(...parts: Array<string | null | undefined>): string {
  return parts
    .map((part) => part?.replace(/\s+/g, ' ').trim() ?? '')
    .filter((part) => part.length > 0)
    .join('. ');
}
