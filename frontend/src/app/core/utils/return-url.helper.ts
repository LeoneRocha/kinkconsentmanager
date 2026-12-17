const CONTROL_CHARS_REGEX = /[\u0000-\u001f\u007f]/;

/**
 * Sanitiza um `returnUrl` vindo de query string ou de estado de navegação.
 * Só aceita caminho interno iniciado por `/`; rejeita `//`, `\`, esquemas (`javascript:`, `http:`),
 * caracteres de controle e valor vazio. Retorna `null` quando o valor não é seguro.
 */
export function sanitizeReturnUrl(raw: string | null | undefined): string | null {
  const candidate = (raw ?? '').trim();
  if (
    candidate.length === 0 ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('\\') ||
    CONTROL_CHARS_REGEX.test(candidate)
  ) {
    return null;
  }
  return candidate;
}
