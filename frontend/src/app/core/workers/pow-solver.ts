export interface SolvePowOptions {
  readonly signal?: AbortSignal;
  readonly onProgress?: (checked: number, max: number) => void;
  readonly batchSize?: number;
}

export type PowWorkerRequest =
  | {
      readonly type: 'solve';
      readonly requestId: string;
      readonly salt: string;
      readonly challenge: string;
      readonly maxNumber: number;
    }
  | {
      readonly type: 'cancel';
      readonly requestId: string;
    };

export type PowWorkerResponse =
  | {
      readonly type: 'solved';
      readonly requestId: string;
      readonly number: number;
    }
  | {
      readonly type: 'not-found';
      readonly requestId: string;
    }
  | {
      readonly type: 'cancelled';
      readonly requestId: string;
    }
  | {
      readonly type: 'error';
      readonly requestId: string;
      readonly message: string;
    };

const DEFAULT_BATCH_SIZE = 1000;

/**
 * Converte um ArrayBuffer de digest em string hexadecimal minúscula.
 */
export function toHexLower(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Resolve o desafio de prova de trabalho:
 * `SHA-256(UTF8("${salt}:${number}"))` em hex lowercase, para `number` em `[1, maxNumber]`.
 *
 * Retorna o número encontrado, ou `null` se cancelado ou não encontrado.
 */
export async function solvePow(
  salt: string,
  challenge: string,
  maxNumber: number,
  options?: SolvePowOptions,
): Promise<number | null> {
  const signal = options?.signal;
  if (signal?.aborted || !Number.isFinite(maxNumber) || maxNumber < 1) {
    return null;
  }

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is not available.');
  }

  const target = challenge.trim().toLowerCase();
  const limit = Math.floor(maxNumber);
  const batchSize =
    options?.batchSize && options.batchSize > 0
      ? Math.floor(options.batchSize)
      : DEFAULT_BATCH_SIZE;
  const encoder = new TextEncoder();
  const onProgress = options?.onProgress;

  for (let current = 1; current <= limit; current++) {
    if (signal?.aborted) {
      return null;
    }

    const payload = encoder.encode(`${salt}:${current}`);
    const digest = await subtle.digest('SHA-256', payload);
    if (toHexLower(digest) === target) {
      onProgress?.(current, limit);
      return current;
    }

    if (current % batchSize === 0 && current < limit) {
      onProgress?.(current, limit);
      await yieldToEventLoop();
      if (signal?.aborted) {
        return null;
      }
    }
  }

  onProgress?.(limit, limit);
  return null;
}
