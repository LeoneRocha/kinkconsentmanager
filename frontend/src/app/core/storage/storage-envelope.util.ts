/**
 * Opções compartilhadas de gravação suportadas por todos os adapters de armazenamento.
 */
export interface StorageOptions {
  readonly expiresInMs?: number;
  /**
   * Só na gravação cifrada: consultada depois da cifra e imediatamente antes de gravar; `false` descarta a gravação
   * (a chave foi apagada ou já recebeu um conteúdo mais novo enquanto se cifrava).
   */
  readonly canWrite?: () => boolean;
}

/**
 * Envelope padrão utilizado para expiração por TTL.
 */
export interface StorageTtlEnvelope<T> {
  readonly __kcmStorageEnvelope: true;
  readonly value: T;
  readonly expiresAt: number;
}

/**
 * Envelope padrão utilizado para payloads criptografados em AES-GCM.
 */
export interface StorageEncryptedEnvelope {
  readonly __kcmEncryptedEnvelope: true;
  readonly v: 1;
  readonly alg: 'AES-GCM';
  readonly payload: string;
  readonly expiresAt?: number;
}

export function isTtlEnvelope(value: unknown): value is StorageTtlEnvelope<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    (value as Record<string, unknown>)['__kcmStorageEnvelope'] === true
  );
}

export function isEncryptedEnvelope(value: unknown): value is StorageEncryptedEnvelope {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    record['__kcmEncryptedEnvelope'] === true &&
    record['v'] === 1 &&
    record['alg'] === 'AES-GCM' &&
    typeof record['payload'] === 'string'
  );
}

export function isExpiredTimestamp(expiresAt: number | undefined): boolean {
  return typeof expiresAt === 'number' && Date.now() > expiresAt;
}

/**
 * Envolve `value` em um envelope TTL apenas quando `options.expiresInMs` finito for informado.
 * Quando omitido, preserva a referência original intacta (essencial para Structured Clone de objetos nativos).
 */
export function wrapWithTtlIfNeeded<T>(
  value: T,
  options?: StorageOptions,
): T | StorageTtlEnvelope<T> {
  if (options?.expiresInMs !== undefined && Number.isFinite(options.expiresInMs)) {
    return {
      __kcmStorageEnvelope: true,
      value,
      expiresAt: Date.now() + Math.max(0, options.expiresInMs),
    } satisfies StorageTtlEnvelope<T>;
  }
  return value;
}

/**
 * Estima o tamanho aproximado em bytes (UTF-16) de um valor arbitrário sem lançar erro em objetos nativos.
 */
export function estimateEntrySizeBytes(key: string, value: unknown): number {
  let serialized = '';
  if (typeof value === 'string') {
    serialized = value;
  } else {
    try {
      serialized = JSON.stringify(value) ?? '';
    } catch {
      serialized = '';
    }
  }
  return (key.length + serialized.length) * 2;
}
