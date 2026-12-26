import { createHash } from 'node:crypto';
import { solvePow, toHexLower } from './pow-solver';

function computeExpectedChallenge(salt: string, secret: number): string {
  return createHash('sha256').update(`${salt}:${secret}`, 'utf8').digest('hex');
}

describe('pow-solver', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should convert an ArrayBuffer to lowercase hexadecimal string', () => {
    // Cenário: bytes conhecidos com valores baixos e altos.
    // Objetivo: garantir padding com zero à esquerda e saída em minúsculas.
    const bytes = new Uint8Array([0x00, 0x0a, 0x1f, 0xff]);

    const result = toHexLower(bytes.buffer);

    expect(result).toBe('000a1fff');
  });

  it('should find a known secret number within maxNumber', async () => {
    // Cenário: desafio SHA-256(UTF8("${salt}:${number}")) para número conhecido.
    // Objetivo: encontrar exatamente o número secreto e reportar progresso final.
    const salt = '0123456789abcdef0123456789abcdef';
    const secret = 37;
    const challenge = computeExpectedChallenge(salt, secret);
    const onProgress = jest.fn();

    const found = await solvePow(salt, challenge.toUpperCase(), 100, {
      batchSize: 10,
      onProgress,
    });

    expect(found).toBe(secret);
    expect(onProgress).toHaveBeenCalledWith(secret, 100);
  });

  it('should return null when secret number is outside maxNumber', async () => {
    // Cenário: número secreto maior que maxNumber permitido.
    // Objetivo: encerrar a busca retornando null sem exceder o limite.
    const salt = 'abcdef0123456789abcdef0123456789';
    const challenge = computeExpectedChallenge(salt, 50);

    const found = await solvePow(salt, challenge, 20, { batchSize: 10 });

    expect(found).toBeNull();
  });

  it('should return null immediately when signal is already aborted', async () => {
    // Cenário: AbortController já cancelado antes de iniciar solvePow.
    // Objetivo: não executar cálculos e retornar null.
    const controller = new AbortController();
    controller.abort();
    const digestSpy = jest.spyOn(globalThis.crypto.subtle, 'digest');

    const found = await solvePow('salt', '0'.repeat(64), 100, { signal: controller.signal });

    expect(found).toBeNull();
    expect(digestSpy).not.toHaveBeenCalled();
  });

  it('should stop and return null when aborted during batching', async () => {
    // Cenário: cancelamento disparado após o primeiro lote via onProgress.
    // Objetivo: interromper a busca e retornar null.
    const salt = 'fedcba9876543210fedcba9876543210';
    const challenge = computeExpectedChallenge(salt, 500);
    const controller = new AbortController();

    const found = await solvePow(salt, challenge, 500, {
      batchSize: 5,
      signal: controller.signal,
      onProgress: () => controller.abort(),
    });

    expect(found).toBeNull();
  });
});
