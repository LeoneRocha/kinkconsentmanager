import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { buildGroup, buildSchema, fixtureUid } from '../testing/checklist-schema.fixtures';
import {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
  ChecklistLocalAutosaveService,
} from './checklist-local-autosave.service';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistStateService } from './checklist-state.service';
import { CRYPTO_KEY_STORE_TOKEN, ICryptoKeyStore } from './crypto-key-store.service';
import { CryptoService, SESSION_CRYPTO_KEY_STORAGE } from './crypto.service';
import {
  ChecklistQuestionType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';

const GUEST_DRAFT_KEY = resolveScopedStorageKey(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, null);
const GUEST_ENABLED_KEY = resolveScopedStorageKey(CHECKLIST_AUTOSAVE_ENABLED_KEY, null);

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

    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    checklistState.setViewMode('classic');
    checklistState.setActiveCategory(1);

    const saveResult = await service.save();
    expect(saveResult.saved).toBe(true);
    expect(saveResult.savedAt).not.toBeNull();
    expect(service.hasStoredDraft()).toBe(true);

    const raw = localStorage.getItem(GUEST_DRAFT_KEY);
    expect(raw).toContain('"__kcmEncryptedEnvelope":true');
    expect(raw).not.toContain('item_rope');

    checklistState.resetAllAnswers();
    service.resetRestoreAttempt();

    const restoreResult = await service.restore();
    expect(restoreResult.restored).toBe(true);
    expect(checklistState.answers()).toEqual({
      item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });
    expect(checklistState.viewMode()).toBe('classic');
    expect(checklistState.activeCategoryIndex()).toBe(1);
  });

  // Cenário: Rascunho local cifrado com o grupo ativo selecionado.
  // Objetivo: Garantir que o payload carregue o activeGroupUid e que o restore o resolva mesmo com o catálogo reordenado.
  it('should preserve activeGroupUid in the encrypted payload and restore it after the catalog is reordered', async () => {
    service.initializeSessionKey();
    const groups = [
      buildGroup({
        id: 'group_alpha',
        order: 1,
        items: [{ id: 'item_alpha', type: ChecklistQuestionType.ScaleMatrix }],
      }),
      buildGroup({
        id: 'group_beta',
        order: 2,
        items: [{ id: 'item_beta', type: ChecklistQuestionType.ScaleMatrix }],
      }),
    ];
    checklistState.initializeSchema(buildSchema({ groups }));
    checklistState.setItemAnswer('item_alpha', { primaryScale: ChecklistScaleLevelType.Enjoy });
    checklistState.setActiveCategory(1);

    expect(service.buildPayload().activeGroupUid).toBe(fixtureUid('group', 'group_beta'));
    expect((await service.save()).saved).toBe(true);

    checklistState.resetAllAnswers();
    service.resetRestoreAttempt();
    checklistState.initializeSchema(buildSchema({ groups: [...groups].reverse() }));

    const restoreResult = await service.restore();

    expect(restoreResult.restored).toBe(true);
    expect(checklistState.activeCategoryIndex()).toBe(0);
    expect(checklistState.state().activeGroupUid).toBe(fixtureUid('group', 'group_beta'));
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
      // Snapshot legado: o valor gravado era a string (v1/v2), lida sem conversão.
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
    expect(checklistState.answers()).toEqual({
      item_rope: { primaryScale: ChecklistScaleLevelType.Favorite },
    });
    expect(sessionStorage.getItem(SESSION_CRYPTO_KEY_STORAGE)).toBeNull();
    expect(storedKey).not.toBeNull();
    expect(storedKey?.extractable).toBe(false);

    // Recria a leitura garantindo que o rascunho agora está cifrado com a nova chave do IndexedDB.
    const reEncryptedEnvelope = localStorage.getItem(GUEST_DRAFT_KEY);
    expect(reEncryptedEnvelope).not.toContain(encryptedLegacyPayload);
    checklistState.resetAllAnswers();
    service.resetRestoreAttempt();
    const secondRestore = await service.restore();
    expect(secondRestore.restored).toBe(true);
    expect(checklistState.answers()).toEqual({
      item_rope: { primaryScale: ChecklistScaleLevelType.Favorite },
    });
  });

  // Cenário: Rotação de chave de sessão tornando blob anterior ilegível e alternância de preferência local.
  // Objetivo: Remover blob ilegível com segurança e persistir preferência booleana em localStorage.
  it('should remove unreadable blob after session key rotation and persist enabled preference', async () => {
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    await service.save();

    jest.spyOn(cryptoService, 'decrypt').mockRejectedValue(new Error('wrong key'));
    checklistState.resetAllAnswers();

    const restored = await service.restore();
    expect(restored.restored).toBe(false);
    expect(service.hasStoredDraft()).toBe(false);

    const repo = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
    service.setEnabled(false);
    expect(service.isEnabled()).toBe(false);
    expect(repo.get<boolean>(GUEST_ENABLED_KEY, 'local')).toBe(false);

    service.setEnabled(true);
    expect(service.isEnabled()).toBe(true);
    expect(repo.get<boolean>(GUEST_ENABLED_KEY, 'local')).toBe(true);
  });

  describe('versionType', () => {
    // Cenário: checklist Mínima (valor 0) e Completa (valor 1) em preenchimento.
    // Objetivo: o snapshot grava versionType, inclusive o 0 (nunca ausente).
    it('should include versionType in the payload, keeping the value 0', () => {
      expect(service.buildPayload().versionType).toBe(0);

      checklistState.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        answers: {},
      });

      expect(service.buildPayload().versionType).toBe(ChecklistVersionType.Complete);
    });

    // Cenário: snapshot cifrado salvo com versionType Completa e restaurado após o reset.
    // Objetivo: o restore repassa o valor ao estado.
    it('should restore the saved versionType', async () => {
      jest
        .spyOn(TestBed.inject(ChecklistCatalogService), 'ensureEditionActive')
        .mockResolvedValue();
      service.initializeSessionKey();
      checklistState.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        answers: {},
      });
      expect((await service.save()).saved).toBe(true);
      checklistState.resetAllAnswers();
      service.resetRestoreAttempt();

      await service.restore();

      expect(checklistState.versionType()).toBe(ChecklistVersionType.Complete);
    });

    // Cenário: snapshot antigo, sem o campo versionType.
    // Objetivo: o restore assume Mínima.
    it('should restore Minimal when the snapshot has no versionType', async () => {
      checklistState.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        answers: {},
      });
      jest.spyOn(service, 'readEncryptedDraft').mockResolvedValue({
        schemaVersion: '3.1',
        savedAt: '2026-12-20T12:00:00.000Z',
        language: 'pt-BR',
        viewMode: 'full',
        activeCategoryIndex: 0,
        answers: {},
      });

      await service.restore();

      expect(checklistState.versionType()).toBe(ChecklistVersionType.Minimal);
    });
  });

  describe('snapshot format v3', () => {
    function loadRopeCatalog(): void {
      const schema = buildSchema({
        groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
      });
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);
      checklistState.initializeSchema(schema);
    }

    // Cenário: Snapshot antigo (v1, sem formatVersion e sem UIDs) gravado por uma versão anterior do app.
    // Objetivo: O snapshot é lido, restaurado e regravado em v3 (números) com o par de UIDs.
    it('should read a legacy v1 snapshot and rewrite it as v3', async () => {
      loadRopeCatalog();
      service.initializeSessionKey();
      await cryptoService.getOrInitializeSessionKey();
      const storage = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
      await storage.setEncrypted(
        CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
        {
          schemaVersion: '2.0',
          savedAt: '2026-12-12T10:00:00.000Z',
          language: 'pt-BR',
          viewMode: 'classic',
          activeCategoryIndex: 0,
          // Snapshot legado: o valor gravado era a string (v1/v2), lida sem conversão.
          answers: { item_rope: { primaryScale: 'favorite' } },
        },
        undefined,
        'local',
      );

      const legacy = await service.readEncryptedDraft();
      expect(legacy?.formatVersion).toBeUndefined();
      // A leitura normaliza a string legada para o enum.
      expect(legacy?.answers['item_rope'].primaryScale).toBe(ChecklistScaleLevelType.Favorite);

      expect((await service.restore()).restored).toBe(true);
      expect(checklistState.answers()['item_rope'].primaryScale).toBe(
        ChecklistScaleLevelType.Favorite,
      );

      expect((await service.save()).saved).toBe(true);
      const rewritten = await service.readEncryptedDraft();
      expect(rewritten?.formatVersion).toBe(3);
      expect(rewritten?.answers['item_rope']).toMatchObject({
        primaryScale: ChecklistScaleLevelType.Favorite,
        legacyId: 'item_rope',
        questionUid: fixtureUid('question', 'item_rope'),
      });
    });

    // Cenário: Ida e volta de um snapshot v2 (save, limpeza do estado, restore).
    // Objetivo: As respostas voltam idênticas e o payload gravado declara formatVersion 3.
    it('should round-trip a v3 snapshot', async () => {
      loadRopeCatalog();
      service.initializeSessionKey();
      await cryptoService.getOrInitializeSessionKey();
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Curious,
      });
      const before = checklistState.answers();
      expect(service.buildPayload().formatVersion).toBe(3);

      expect((await service.save()).saved).toBe(true);
      checklistState.resetAllAnswers();
      service.resetRestoreAttempt();

      expect((await service.restore()).restored).toBe(true);
      expect(checklistState.answers()).toMatchObject(before);
    });
  });

  // Cenário: snapshot antigo, sem o campo viewMode, restaurado e salvo de novo sem escolha de modo.
  // Objetivo: a ausência continua detectável, sem gravar o padrão 'stepper' como se fosse escolha.
  it('should keep the view mode absent when the snapshot never had one', async () => {
    // Arrange
    service.initializeSessionKey();
    checklistState.restoreFromEncryptedAutosave({
      answers: { item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy } },
    });

    // Act
    await service.save();
    const stored = await service.readEncryptedDraft();

    // Assert
    expect(stored).not.toBeNull();
    expect(stored?.viewMode).toBeUndefined();
    expect(checklistState.savedViewMode()).toBeNull();
    expect(checklistState.viewMode()).toBe('stepper');
  });

  // Cenário: modo escolhido pela pessoa, depois limpeza das respostas.
  // Objetivo: a escolha vale como salva, inclusive a 'stepper', e é esquecida na limpeza.
  it('should remember a chosen view mode until the answers are reset', () => {
    // Act
    checklistState.confirmStartMode('stepper');
    const chosen = checklistState.savedViewMode();
    checklistState.resetAllAnswers();

    // Assert
    expect(chosen).toBe('stepper');
    expect(checklistState.savedViewMode()).toBeNull();
  });
});
