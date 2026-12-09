/**
 * Valida e normaliza a URL se for um embed Tally permitido (`https://tally.so/...` ou subdomínio).
 * Rejeita qualquer outro protocolo/host retornando `null`.
 */
export function normalizeAllowedTallyEmbedUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'tally.so' && !host.endsWith('.tally.so')) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Valida se a URL é um embed Tally permitido (`https://tally.so/...` ou subdomínio).
 * Rejeita qualquer outro protocolo/host.
 */
export function isAllowedTallyEmbedUrl(rawUrl: string): boolean {
  return normalizeAllowedTallyEmbedUrl(rawUrl) !== null;
}

/** Fingerprint curto não criptográfico da senha de config (não armazena a senha). */
export function fingerprintInvitePassword(password: string): string {
  let hash = 5381;
  for (let i = 0; i < password.length; i++) {
    hash = ((hash << 5) + hash) ^ (password.codePointAt(i) ?? 0);
  }
  return `${password.length}:${hash >>> 0}`;
}
