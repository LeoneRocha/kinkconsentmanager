import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
  ChecklistLocalAutosaveService,
} from './checklist-local-autosave.service';
import { ChecklistStateService } from './checklist-state.service';
import { CRYPTO_KEY_STORE_TOKEN, ICryptoKeyStore } from './crypto-key-store.service';
import { CryptoService, SESSION_CRYPTO_KEY_STORAGE } from './crypto.service';

describe('ChecklistLocalAutosaveService', () => {
  let service: ChecklistLocalAutosaveService;
  let checklistState: ChecklistStateService;
  let cryptoService: CryptoService;
  let storedKey: CryptoKey | null;
  let keyStoreMock: ICryptoKeyStore;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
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
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: CRYPTO_KEY_STORE_TOKEN, useValue: keyStoreMock },
      ],
    });

    service = TestBed.inject(ChecklistLocalAutosaveService);
    checklistState = TestBed.inject(ChecklistStateService);
    cryptoService = TestBed.inject(CryptoService);
  });

  afterEach(async () => {
    await cryptoService.resetSessionKey();
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: Persistência local criptografada AES-GCM com chave não extraível em IndexedDB.
  // Objetivo: Garantir que save() não grave texto plano nem chave em sessionStorage e restore() hidrate o estado.
  it('should encrypt answers in localStorage using non-extractable store key and restore them', async () => {
    service.initializeSessionKey();
    const key = await cryptoService.getOrInitializeSessionKey();
    expect(key.extractable).toBe(false);
    expect(sessionStorage.getItem(SESSION_CRYPTO_KEY_STORAGE)).toBeNull();

    checklistState.setItemAnswer('item_rope', { primaryScale: 'enjoy' });
    checklistState.setViewMode('classic');
    checklistState.setActiveCategory(1);

    const saveResult = await service.save();
    expect(saveResult.saved).toBe(true);
    expect(saveResult.savedAt).not.toBeNull();
    expect(service.hasStoredDraft()).toBe(true);

    const raw = localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY);
    expect(raw).toContain('"__kcmEncryptedEnvelope":true');
    expect(raw).not.toContain('item_rope');

    checklistState.resetAllAnswers();
    service.resetRestoreAttempt();

    const restoreResult = await service.restore();
    expect(restoreResult.restored).toBe(true);
    expect(checklistState.answers()).toEqual({ item_rope: { primaryScale: 'enjoy' } });
    expect(checklistState.viewMode()).toBe('classic');
    expect(checklistState.activeCategoryIndex()).toBe(1);
  });

  // Cenário: Migração transparente de rascunho cifrado com a chave legada em sessionStorage (`kcm_session_crypto_key_v1`).
  // Objetivo: Decifrar com a chave antiga, recifrar com a nova chave não extraível em IndexedDB e apagar a antiga.
  it('should transparently migrate legacy sessionStorage-key draft to non-extractable IndexedDB key and remove old key', async () => {
    const legacyExtractableKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt'],
    );
    const rawKeyBytes = new Uint8Array(await crypto.subtle.exportKey('raw', legacyExtractableKey));
    const legacyBase64 = btoa(
      Array.from(rawKeyBytes, (byte) => String.fromCodePoint(byte)).join(''),
    );
    sessionStorage.setItem(SESSION_CRYPTO_KEY_STORAGE, legacyBase64);

    const legacyDraft = {
      schemaVersion: '1.0.0',
      savedAt: '2026-12-12T10:00:00.000Z',
      language: 'pt-BR',
      viewMode: 'classic',
      activeCategoryIndex: 2,
      answers: { item_rope: { primaryScale: 'favorite' } },
    };
    const encryptedLegacyPayload = await cryptoService.encrypt(
      JSON.stringify(legacyDraft),
      legacyExtractableKey,
    );
    localStorage.setItem(
      CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
      JSON.stringify({
        __kcmEncryptedEnvelope: true,
        v: 1,
        alg: 'AES-GCM',
        payload: encryptedLegacyPayload,
      }),
    );

    const restoreResult = await service.restore();

    expect(restoreResult.restored).toBe(true);
    expect(checklistState.answers()).toEqual({ item_rope: { primaryScale: 'favorite' } });
    expect(sessionStorage.getItem(SESSION_CRYPTO_KEY_STORAGE)).toBeNull();
    expect(storedKey).not.toBeNull();
    expect(storedKey?.extractable).toBe(false);

    // Recria a leitura garantindo que o rascunho agora está cifrado com a nova chave do IndexedDB.
    const reEncryptedEnvelope = localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY);
    expect(reEncryptedEnvelope).not.toContain(encryptedLegacyPayload);
    checklistState.resetAllAnswers();
    service.resetRestoreAttempt();
    const secondRestore = await service.restore();
    expect(secondRestore.restored).toBe(true);
    expect(checklistState.answers()).toEqual({ item_rope: { primaryScale: 'favorite' } });
  });

  // Cenário: Rotação de chave de sessão tornando blob anterior ilegível e alternância de preferência local.
  // Objetivo: Remover blob ilegível com segurança e persistir preferência booleana em localStorage.
  it('should remove unreadable blob after session key rotation and persist enabled preference', async () => {
    checklistState.setItemAnswer('item_rope', { primaryScale: 'favorite' });
    await service.save();

    await cryptoService.resetSessionKey();
    checklistState.resetAllAnswers();

    const restored = await service.restore();
    expect(restored.restored).toBe(false);
    expect(service.hasStoredDraft()).toBe(false);

    const repo = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
    service.setEnabled(false);
    expect(service.isEnabled()).toBe(false);
    expect(repo.get<boolean>(CHECKLIST_AUTOSAVE_ENABLED_KEY, 'local')).toBe(false);

    service.setEnabled(true);
    expect(service.isEnabled()).toBe(true);
    expect(repo.get<boolean>(CHECKLIST_AUTOSAVE_ENABLED_KEY, 'local')).toBe(true);
  });
});
