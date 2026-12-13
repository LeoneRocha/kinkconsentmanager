import { TestBed } from '@angular/core/testing';
import { CRYPTO_KEY_STORE_TOKEN, ICryptoKeyStore } from './crypto-key-store.service';
import { CryptoService, SESSION_CRYPTO_KEY_STORAGE } from './crypto.service';

describe('CryptoService', () => {
  let service: CryptoService;
  let storedKey: CryptoKey | null;
  let keyStoreMock: ICryptoKeyStore;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    storedKey = null;
    keyStoreMock = {
      getKey: jest.fn(async () => storedKey),
      saveKey: jest.fn(async (key: CryptoKey) => {
        storedKey = key;
      }),
      deleteKey: jest.fn(async () => {
        storedKey = null;
      }),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: CRYPTO_KEY_STORE_TOKEN, useValue: keyStoreMock }],
    });
    service = TestBed.inject(CryptoService);
  });

  afterEach(async () => {
    await service.resetSessionKey();
    sessionStorage.clear();
    localStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: Geração de chave AES-GCM 256-bit não extraível (Onda 8).
  // Objetivo: Garantir que generateKey() crie chave com extractable=false que recusa exportação.
  it('should generate non-extractable 256-bit AES-GCM keys using Web Crypto API', async () => {
    expect(service.isSupported()).toBe(true);

    const key = await service.generateKey();
    expect(key.extractable).toBe(false);
    await expect(service.exportKey(key)).rejects.toThrow();

    const ciphertext = await service.encrypt('consent-secret', key);
    const decrypted = await service.decrypt(ciphertext, key);
    expect(decrypted).toBe('consent-secret');
  });

  // Cenário: Criptografia e descriptografia com IV aleatório e texto UTF-8/português.
  // Objetivo: Garantir que textos idênticos gerem ciphertexts distintos (IV aleatório) e preservem acentuação.
  it('should encrypt and decrypt UTF-8 JSON payloads with unique IVs per call', async () => {
    const payload = JSON.stringify({
      safeword: 'Semáforo — atenção redobrada',
      notes: 'Limites rígidos e preferência por aftercare',
    });

    const cipherA = await service.encrypt(payload);
    const cipherB = await service.encrypt(payload);

    expect(cipherA).not.toBe(cipherB);
    expect(cipherA).not.toContain('Semáforo');
    expect(cipherA).not.toContain('safeword');

    expect(await service.decrypt(cipherA)).toBe(payload);
    expect(await service.decrypt(cipherB)).toBe(payload);
  });

  // Cenário: Persistência da chave não extraível no ICryptoKeyStore (IndexedDB) sem gravar em sessionStorage.
  // Objetivo: Garantir que a chave não vaze para sessionStorage e seja reutilizada entre instâncias.
  it('should persist non-extractable key in keyStore without writing to sessionStorage', async () => {
    const key1 = await service.getOrInitializeSessionKey();
    expect(key1.extractable).toBe(false);
    expect(keyStoreMock.saveKey).toHaveBeenCalledWith(key1);
    expect(sessionStorage.getItem(SESSION_CRYPTO_KEY_STORAGE)).toBeNull();

    const encrypted = await service.encrypt('dados-da-sessao', key1);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: CRYPTO_KEY_STORE_TOKEN, useValue: keyStoreMock }],
    });
    const freshInstance = TestBed.inject(CryptoService);

    const decrypted = await freshInstance.decrypt(encrypted);
    expect(decrypted).toBe('dados-da-sessao');
    expect(sessionStorage.getItem(SESSION_CRYPTO_KEY_STORAGE)).toBeNull();
  });

  // Cenário: Chave legada corrompida em sessionStorage.
  // Objetivo: Limpar chave legada corrompida sem quebrar e manter chave não extraível em IndexedDB.
  it('should clean corrupted legacy sessionStorage key and use non-extractable store key', async () => {
    sessionStorage.setItem(SESSION_CRYPTO_KEY_STORAGE, 'invalid-base64!!!');

    const importedLegacy = await service.importLegacySessionKey();
    expect(importedLegacy).toBeNull();
    expect(sessionStorage.getItem(SESSION_CRYPTO_KEY_STORAGE)).toBeNull();

    const activeKey = await service.getOrInitializeSessionKey();
    expect(activeKey.extractable).toBe(false);
    const cipher = await service.encrypt('ok', activeKey);
    expect(await service.decrypt(cipher, activeKey)).toBe('ok');
  });

  // Cenário: Descriptografia com outra chave, ciphertext adulterado ou resetSessionKey().
  // Objetivo: Rejeitar payloads adulterados ou criptografados por outra sessão/chave.
  it('should reject tampered payloads and fail decryption after resetSessionKey()', async () => {
    const keyA = await service.generateKey();
    const keyB = await service.generateKey();

    const cipher = await service.encrypt('segredo', keyA);
    await expect(service.decrypt(cipher, keyB)).rejects.toThrow();

    const rawBytes = Uint8Array.from(atob(cipher), (c) => c.codePointAt(0) ?? 0);
    rawBytes[rawBytes.length - 1] ^= 0xff;
    const tampered = btoa(Array.from(rawBytes, (b) => String.fromCodePoint(b)).join(''));
    await expect(service.decrypt(tampered, keyA)).rejects.toThrow();
    await expect(service.decrypt(btoa('short'), keyA)).rejects.toThrow();

    const sessionCipher = await service.encrypt('sessao-antiga');
    await service.resetSessionKey();
    expect(keyStoreMock.deleteKey).toHaveBeenCalled();
    await expect(service.decrypt(sessionCipher)).rejects.toThrow();
  });
});
