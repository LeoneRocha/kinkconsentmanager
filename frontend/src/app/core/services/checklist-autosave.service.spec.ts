import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { Component, DestroyRef, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, Subject } from 'rxjs';
import { AuthUser, CloudChecklistDto } from '../models';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { buildGroup, buildSchema, fixtureUid } from '../testing/checklist-schema.fixtures';
import {
  BROWSER_STORAGE_REPOSITORY_TOKEN,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../repositories';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import { StorageScopeService } from '../storage/storage-scope.service';
import { I18nService } from './i18n.service';
import { AuthService } from './auth.service';
import { markAccountConsulted } from '../testing/account-consulted';
import { API_BASE_URL } from './base-data.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistStateService } from './checklist-state.service';
import {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_AUTOSAVE_INTERVAL_MS,
  CLEAR_WAIT_MS,
  CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
  CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
  ChecklistAutosaveService,
  DEFAULT_AUTOSAVE_INTERVAL_MS,
  DEFAULT_ONLINE_DEBOUNCE_MS,
} from './checklist-autosave.service';
import { ChecklistCloudAutosaveService } from './checklist-cloud-autosave.service';
import { ChecklistLocalAutosaveService } from './checklist-local-autosave.service';
import { CRYPTO_KEY_STORE_TOKEN, ICryptoKeyStore } from './crypto-key-store.service';
import { CryptoService, SESSION_CRYPTO_KEY_STORAGE } from './crypto.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';
import { ChecklistQuestionType, ChecklistScaleLevelType } from '../models/enums';
import { settle } from '../testing/settle';

/** Chaves do visitante e da conta `MOCK_AUTH_USER` (id 2). */
const GUEST_DRAFT_KEY = resolveScopedStorageKey(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, null);
const ACCOUNT_DRAFT_KEY = resolveScopedStorageKey(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, 2);
const GUEST_ENABLED_KEY = resolveScopedStorageKey(CHECKLIST_AUTOSAVE_ENABLED_KEY, null);
const ACCOUNT_ONLINE_ENABLED_KEY = resolveScopedStorageKey(
  CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
  2,
);

@Component({
  selector: 'app-autosave-host-stub',
  template: '',
})
class AutosaveHostStubComponent {
  readonly autosave = inject(ChecklistAutosaveService);
  readonly destroyRef = inject(DestroyRef);
}

const ROPE_CATALOG = buildSchema({
  groups: [
    buildGroup({
      id: 'g_rope',
      items: [{ id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix }],
    }),
  ],
});

/** O payload v2 só leva respostas com UID resolvível, então o catálogo precisa estar carregado. */
function loadRopeCatalog(): void {
  TestBed.inject(ChecklistCatalogService).load({ version: '2.0', source: 'static' }).subscribe();
}

const MOCK_AUTH_USER: AuthUser = {
  id: 2,
  login: 'user.kink',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
};

function authenticateInMemory(
  httpMock: HttpTestingController,
  user: AuthUser = MOCK_AUTH_USER,
): void {
  const authService = TestBed.inject(AuthService);
  authService.login({ loginOrEmail: user.login, password: 'Strong@123' }).subscribe();
  httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
    isSuccess: true,
    statusCode: 200,
    data: {
      user,
      accessToken: 'jwt-online-token',
      expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
    },
  });
}

import { ACCOUNT_WAIT_MS } from './checklist-cloud-autosave.service';

describe('ChecklistAutosaveService', () => {
  let service: ChecklistAutosaveService;
  let checklistState: ChecklistStateService;
  let cryptoService: CryptoService;
  let httpMock: HttpTestingController;
  let feedbackHost: UiFeedbackHostService;
  let persistedStoreKey: CryptoKey | null;
  let sharedKeyStoreMock: ICryptoKeyStore;

  const configureAutosaveModule = (): void => {
    TestBed.configureTestingModule({
      imports: [AutosaveHostStubComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: CRYPTO_KEY_STORE_TOKEN, useValue: sharedKeyStoreMock },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: { kind: 'static', load: () => of(ROPE_CATALOG) },
          multi: true,
        },
      ],
    });

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        cloudSyncConflictTitle: 'Encontramos respostas locais e on-line',
        cloudSyncConflictMessage: 'Escolha qual versão manter.',
        cloudSyncConflictUseOnline: 'Usar versão on-line',
        cloudSyncConflictUseLocal: 'Manter versão local e enviar on-line',
      },
    });
    translate.use('pt-BR');

    service = TestBed.inject(ChecklistAutosaveService);
    checklistState = TestBed.inject(ChecklistStateService);
    cryptoService = TestBed.inject(CryptoService);
    httpMock = TestBed.inject(HttpTestingController);
    feedbackHost = TestBed.inject(UiFeedbackHostService);
  };

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    localStorage.clear();
    sessionStorage.clear();
    persistedStoreKey = null;
    sharedKeyStoreMock = {
      getKey: jest.fn(async () => persistedStoreKey),
      saveKey: jest.fn(async (key: CryptoKey) => {
        persistedStoreKey = key;
      }),
    };
    configureAutosaveModule();
  });

  afterEach(async () => {
    service.stop();
    httpMock.verify();
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  // Cenário: Autosave periódico a cada 1 minuto (60.000 ms) com chave não extraível e payload cifrado.
  // Objetivo: Garantir salvamento em JSON criptografado apenas quando há alterações, sem gravar chave em sessionStorage.
  it('should save encrypted full JSON every 1 minute when dirty and skip idle ticks', async () => {
    const repo = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
    const setEncryptedSpy = jest.spyOn(repo, 'setEncrypted');

    service.start();
    const activeKey = await cryptoService.getOrInitializeSessionKey();

    expect(service.isRunning()).toBe(true);
    expect(service.isEncrypted()).toBe(true);
    expect(activeKey.extractable).toBe(false);
    expect(sessionStorage.getItem(SESSION_CRYPTO_KEY_STORAGE)).toBeNull();

    // Primeiro tick sem respostas -> não grava
    await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);
    expect(setEncryptedSpy).not.toHaveBeenCalled();

    // Registra preenchimento com observação sensível
    checklistState.setItemAnswer('item_safeword', {
      selectedOption: 'opt_other',
      otherText: 'palavra-secreta-pessoal',
    });
    checklistState.setViewMode('classic');
    expect(service.hasUnsavedChanges()).toBe(true);

    // Avança 1 minuto -> dispara salvamento criptografado e aguarda conclusão da Web Crypto API
    await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);
    const pendingSave = setEncryptedSpy.mock.results[0]?.value as Promise<boolean> | undefined;
    expect(pendingSave).toBeDefined();
    await pendingSave;
    await Promise.resolve();
    await Promise.resolve();

    expect(setEncryptedSpy).toHaveBeenCalledTimes(1);
    expect(service.hasUnsavedChanges()).toBe(false);
    expect(service.lastAutosavedAt()).not.toBeNull();

    const rawEncrypted = localStorage.getItem(GUEST_DRAFT_KEY);
    expect(rawEncrypted).toBeTruthy();
    expect(rawEncrypted).toContain('"__kcmEncryptedEnvelope":true');
    expect(rawEncrypted).not.toContain('item_safeword');
    expect(rawEncrypted).not.toContain('palavra-secreta-pessoal');

    // Novo tick de 1 minuto sem mudanças adicionais -> não reescreve no storage
    await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);
    expect(setEncryptedSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Restauração do preenchimento criptografado dentro da mesma sessão do navegador.
  // Objetivo: Descriptografar e hidratar respostas, idioma/viewMode e timestamp na ChecklistStateService.
  it('should decrypt and restore full filling JSON within the same browser session', async () => {
    checklistState.setItemAnswer('item_rope', {
      primaryScale: ChecklistScaleLevelType.Enjoy,
      secondaryScale: ChecklistScaleLevelType.Curious,
    });
    checklistState.setViewMode('full');
    checklistState.setActiveCategory(2);

    expect(await service.saveNow()).toBe(true);

    // Nova instância na mesma sessão (sessionStorage preserva a chave de sessão)
    TestBed.resetTestingModule();
    configureAutosaveModule();

    const restoredChecklistState = checklistState;
    const restoredAutosave = service;
    const restoredCrypto = cryptoService;

    expect(restoredChecklistState.answers()).toEqual({});

    const ok = await restoredAutosave.restoreFromAutosave();
    expect(ok).toBe(true);
    // O catálogo da edição é carregado antes do parse, então a resposta restaurada já carrega os UIDs.
    expect(restoredChecklistState.answers()).toEqual({
      item_rope: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Curious,
        legacyId: 'item_rope',
        questionUid: fixtureUid('question', 'item_rope'),
      },
    });
    expect(restoredChecklistState.viewMode()).toBe('full');
    expect(restoredChecklistState.activeCategoryIndex()).toBe(2);
    expect(restoredAutosave.lastAutosavedAt()).not.toBeNull();

    restoredAutosave.stop();
  });

  // Cenário: Nova sessão sem a chave anterior (simulada com a decifra recusada).
  // Objetivo: Falhar de forma segura na descriptografia, remover o blob ilegível e não lançar exceção.
  it('should return false and remove unreadable autosave blob when session key is rotated', async () => {
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    expect(await service.saveNow()).toBe(true);
    expect(localStorage.getItem(GUEST_DRAFT_KEY)).not.toBeNull();

    // Simula fechamento/abertura de sessão gerando nova chave de sessão
    jest.spyOn(cryptoService, 'decrypt').mockRejectedValue(new Error('wrong key'));
    checklistState.resetAllAnswers();

    const restored = await service.restoreFromAutosave();
    expect(restored).toBe(false);
    expect(checklistState.answers()).toEqual({});
    expect(localStorage.getItem(GUEST_DRAFT_KEY)).toBeNull();
  });

  // Cenário: Limpeza explícita do autosave e destruição automática via DestroyRef.
  // Objetivo: Garantir que clearAutosave apague o registro criptografado e que DestroyRef pare o intervalo.
  it('should clear encrypted autosave on clearAutosave() and stop timer automatically on DestroyRef destroy', async () => {
    const fixture = TestBed.createComponent(AutosaveHostStubComponent);
    const { autosave, destroyRef } = fixture.componentInstance;

    autosave.start(destroyRef);
    await Promise.resolve();
    expect(autosave.isRunning()).toBe(true);

    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    expect(await autosave.saveNow()).toBe(true);
    expect(autosave.lastAutosavedAt()).not.toBeNull();

    autosave.clearAutosave();
    expect(autosave.lastAutosavedAt()).toBeNull();
    expect(localStorage.getItem(GUEST_DRAFT_KEY)).toBeNull();

    fixture.destroy();
    expect(autosave.isRunning()).toBe(false);
  });

  it('should persist disabled state, stop periodic autosaving, skip saveIfDirty, and resume when re-enabled', async () => {
    const repo = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
    const setEncryptedSpy = jest.spyOn(repo, 'setEncrypted');

    service.start();
    await cryptoService.getOrInitializeSessionKey();
    expect(service.isEnabled()).toBe(true);
    expect(service.isRunning()).toBe(true);

    service.setEnabled(false);
    expect(service.isEnabled()).toBe(false);
    expect(service.isRunning()).toBe(false);
    expect(repo.get<boolean>(GUEST_ENABLED_KEY, 'local')).toBe(false);

    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    expect(await service.saveIfDirty()).toBe(false);
    await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);
    expect(setEncryptedSpy).not.toHaveBeenCalled();

    // Manual save still works when auto-save is disabled
    expect(await service.saveNow()).toBe(true);
    expect(setEncryptedSpy).toHaveBeenCalledTimes(1);

    // Re-enable -> persists true and resumes periodic timer
    service.setEnabled(true);
    expect(service.isEnabled()).toBe(true);
    expect(service.isRunning()).toBe(true);
    expect(repo.get<boolean>(GUEST_ENABLED_KEY, 'local')).toBe(true);

    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);
    const pendingSave = setEncryptedSpy.mock.results[1]?.value as Promise<boolean> | undefined;
    expect(pendingSave).toBeDefined();
    await pendingSave;
    expect(setEncryptedSpy).toHaveBeenCalledTimes(2);
  });

  // Cenário: Usuário autenticado preenche respostas com debounce on-line (2,5s) sem gravar em localStorage.
  // Objetivo: Confirmar persistência via PUT /api/v1/checklists/current, ausência de gravação local e exclusão via DELETE.
  it('should save online with debounce when authenticated, skip localStorage, and delete on clearAutosave()', async () => {
    loadRopeCatalog();
    authenticateInMemory(httpMock);

    expect(service.persistenceMode()).toBe('online');
    expect(service.isOnlineMode()).toBe(true);
    expect(service.isEnabled()).toBe(true);

    service.start();
    const initialGet = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(initialGet.request.method).toBe('GET');
    initialGet.flush(
      { isSuccess: false, statusCode: 404 },
      { status: 404, statusText: 'Not Found' },
    );
    await jest.advanceTimersByTimeAsync(0);
    // Primeiro checklist logado: o POST de pré-preenchimento falha e o fluxo segue vazio.
    httpMock
      .expectOne('https://api.example.test/api/v1/checklists')
      .flush({}, { status: 500, statusText: 'Server Error' });
    await Promise.resolve();
    await Promise.resolve();

    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    expect(service.hasUnsavedChanges()).toBe(true);

    // Avança 2,5s do debounce reativo -> dispara PUT sem tocar no localStorage
    await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);
    const putReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body.expectedVersion).toBeNull();
    expect(JSON.parse(putReq.request.body.answersJson).formatVersion).toBe(3);
    expect(putReq.request.body.answersJson).toContain('item_rope');

    const cloudDto: CloudChecklistDto = {
      id: 1,
      schemaVersion: '1.0.0',
      language: 'pt-BR',
      answersJson: putReq.request.body.answersJson,
      clientUpdatedAtUtc: '2026-11-27T12:00:00.000Z',
      version: 1,
      status: 'InProgress',
      isComplete: false,
      completedAtUtc: null,
      isShareEnabled: false,
      shareToken: null,
      sharedAtUtc: null,
      createdAt: '2026-11-27T12:00:00.000Z',
      updatedAt: '2026-11-27T12:00:00.000Z',
    };
    putReq.flush({ isSuccess: true, statusCode: 200, data: cloudDto });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(service.remoteVersion()).toBe(1);
    expect(service.hasUnsavedChanges()).toBe(false);
    expect(service.syncError()).toBe(false);
    expect(localStorage.getItem(GUEST_DRAFT_KEY)).toBeNull();

    // Limpar tudo dispara DELETE /api/v1/checklists/current, já sem envio em curso
    await jest.advanceTimersByTimeAsync(0);
    const clearPromise = service.clearAutosave();
    const deleteReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush({ isSuccess: true, statusCode: 200, data: true });
    await clearPromise;

    expect(service.remoteVersion()).toBeNull();
    expect(service.lastAutosavedAt()).toBeNull();
  });

  // Cenário: Usuário logado desliga o switch on-line e usa o botão Salvar manualmente, além de tratar erro de rede.
  // Objetivo: Garantir que switch desligado bloqueie autosave automático mas mantenha saveNow() funcional.
  it('should respect disabled online toggle for auto-save while keeping manual saveNow() and capturing network errors', async () => {
    loadRopeCatalog();
    authenticateInMemory(httpMock);
    markAccountConsulted();

    service.setEnabled(false);
    expect(service.isEnabled()).toBe(false);
    expect(localStorage.getItem(ACCOUNT_ONLINE_ENABLED_KEY)).toBe('false');

    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    expect(await service.saveIfDirty()).toBe(false);
    httpMock.expectNone('https://api.example.test/api/v1/checklists/current');

    // Falha de rede no saveNow manual mantém syncError=true e hasUnsavedChanges=true
    const failedSavePromise = service.saveNow();
    await Promise.resolve();
    const failPut = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    failPut.error(new ProgressEvent('error'));
    expect(await failedSavePromise).toBe(false);
    expect(service.syncError()).toBe(true);
    expect(service.hasUnsavedChanges()).toBe(true);

    // Retry manual bem-sucedido limpa syncError
    const retrySavePromise = service.saveNow();
    await Promise.resolve();
    const okPut = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    okPut.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 1,
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: okPut.request.body.answersJson,
        clientUpdatedAtUtc: '2026-11-27T12:05:00.000Z',
        version: 1,
        createdAt: '2026-11-27T12:05:00.000Z',
        updatedAt: '2026-11-27T12:05:00.000Z',
      },
    });
    expect(await retrySavePromise).toBe(true);
    expect(service.syncError()).toBe(false);
    expect(service.hasUnsavedChanges()).toBe(false);
  });

  // Cenário: Transição Anônimo -> Logado com rascunho local e banco vazio, seguida de conflito e logout.
  // Objetivo: Migrar rascunho anônimo para a nuvem no login, resolver conflito 409/local e limpar tudo no logout.
  it('should migrate local draft when cloud is empty, resolve conflicts, and clear memory on logout', async () => {
    loadRopeCatalog();
    // 1. Preenche anônimo antes do login
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Curious });
    expect(await service.saveNow()).toBe(true);
    expect(localStorage.getItem(GUEST_DRAFT_KEY)).not.toBeNull();

    // 2. Autentica via AuthService.login e sincroniza -> banco retorna 404, logo migra via PUT e remove localStorage
    const authService = TestBed.inject(AuthService);
    authService.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
    const loginReq = httpMock.expectOne('https://api.example.test/api/v1/auth/login');
    const futureExpiry = new Date(Date.now() + 3600_000).toISOString();
    loginReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        accessToken: 'jwt-online-token',
        refreshToken: 'refresh-online-token',
        expiresAtUtc: futureExpiry,
        refreshTokenExpiresAtUtc: futureExpiry,
        user: MOCK_AUTH_USER,
      },
    });

    const syncPromise = service.syncOnSessionStarted();
    const getReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    getReq.flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' });
    // A cifra real roda fora do laço de eventos: espera o PUT aparecer.
    let [migratePut] = httpMock.match('https://api.example.test/api/v1/checklists/current');
    for (let attempt = 0; !migratePut && attempt < 500; attempt += 1) {
      await settle();
      [migratePut] = httpMock.match('https://api.example.test/api/v1/checklists/current');
    }
    expect(migratePut.request.method).toBe('PUT');
    expect(migratePut.request.body.answersJson).toContain('item_rope');
    migratePut.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 5,
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: migratePut.request.body.answersJson,
        clientUpdatedAtUtc: '2026-11-27T12:10:00.000Z',
        version: 1,
        createdAt: '2026-11-27T12:10:00.000Z',
        updatedAt: '2026-11-27T12:10:00.000Z',
      },
    });
    expect(await syncPromise).toBe(true);
    expect(localStorage.getItem(GUEST_DRAFT_KEY)).toBeNull();
    expect(localStorage.getItem(ACCOUNT_DRAFT_KEY)).toBeNull();
    expect(service.remoteVersion()).toBe(1);

    // 3. Simula conflito 409 ao salvar e usuário escolhe manter versão local e sobrescrever
    jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(false));
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    const conflictSavePromise = service.saveNow();
    await Promise.resolve();

    const putConflict = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(putConflict.request.body.expectedVersion).toBe(1);
    putConflict.flush(
      { isSuccess: false, statusCode: 409, messageKey: 'Checklist.VersionConflict' },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();

    // Comparação antes do diálogo: o remoto tem respostas diferentes.
    httpMock
      .expectOne('https://api.example.test/api/v1/checklists/current')
      .flush({ isSuccess: true, statusCode: 200, data: remoteChecklist('{}', 2) });
    await settle();

    const overwritePut = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(overwritePut.request.body.expectedVersion).toBeNull();
    overwritePut.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 5,
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: overwritePut.request.body.answersJson,
        clientUpdatedAtUtc: '2026-11-27T12:12:00.000Z',
        version: 3,
        createdAt: '2026-11-27T12:10:00.000Z',
        updatedAt: '2026-11-27T12:12:00.000Z',
      },
    });
    expect(await conflictSavePromise).toBe(true);
    expect(service.remoteVersion()).toBe(3);

    // 4. Logout limpa respostas da memória, versão remota, rascunho da conta e sessionStorage; a chave fica
    sessionStorage.setItem('temp_session_entry', 'sensitive');
    service.handleLogoutCleanup();
    expect(checklistState.answers()).toEqual({});
    expect(service.remoteVersion()).toBeNull();
    expect(service.lastAutosavedAt()).toBeNull();
    expect(localStorage.getItem(ACCOUNT_DRAFT_KEY)).toBeNull();
    expect(sessionStorage.getItem('temp_session_entry')).toBeNull();
  });

  // Cenário: a tarefa exclusiva rejeita, ou lança de forma síncrona antes de devolver a promessa.
  // Objetivo: a trava é liberada (isSaving volta a false), o erro propaga e um novo saveNow volta a funcionar.
  it.each([
    ['rejects', (): Promise<never> => Promise.reject(new Error('boom'))],
    [
      'throws synchronously',
      (): Promise<never> => {
        throw new Error('boom');
      },
    ],
  ])('should release the lock when the exclusive task %s', async (_label, task) => {
    // Arrange
    expect(service.isSaving()).toBe(false);

    // Act
    const run = service.runExclusive(task);
    await expect(run).rejects.toThrow('boom');

    // Assert
    expect(service.isSaving()).toBe(false);
    await expect(service.runExclusive(() => Promise.resolve('ok'))).resolves.toBe('ok');
  });

  describe('exclusive task with a wait limit', () => {
    const LIMIT_MS = 1_000;

    /** Ocupa a trava até `finish` ou `fail`. */
    const holdLock = (): { finish: () => void; fail: () => void; ended: Promise<unknown> } => {
      let finish!: () => void;
      let fail!: () => void;
      const held = new Promise<void>((resolve, reject) => {
        finish = resolve;
        fail = () => reject(new Error('boom'));
      });
      const ended = service.runExclusive(() => held).catch(() => undefined);
      return { finish, fail, ended };
    };

    // Cenário: a tarefa anterior não termina dentro do limite e só é liberada depois.
    // Objetivo: desistir com `null` e nunca rodar a tarefa.
    it('should give up and never run the task when the lock is not released in time', async () => {
      // Arrange
      const holder = holdLock();
      const task = jest.fn().mockResolvedValue('late');

      // Act
      const waiting = service.runExclusiveWithin(LIMIT_MS, task);
      await jest.advanceTimersByTimeAsync(LIMIT_MS);
      const result = await waiting;
      holder.finish();
      await holder.ended;
      await jest.advanceTimersByTimeAsync(LIMIT_MS);

      // Assert
      expect(result).toBeNull();
      expect(task).not.toHaveBeenCalled();
      expect(service.isSaving()).toBe(false);
    });

    // Cenário: a tarefa anterior termina, bem ou com erro, antes do limite.
    // Objetivo: rodar a tarefa e não deixar temporizador pendente.
    it.each(['finish', 'fail'] as const)(
      'should run the task and clear the timer when the previous one ends with %s',
      async (ending) => {
        // Arrange
        const holder = holdLock();
        const timersBefore = jest.getTimerCount();

        // Act
        const waiting = service.runExclusiveWithin(LIMIT_MS, () => Promise.resolve('ok'));
        holder[ending]();
        const result = await waiting;

        // Assert
        await expect(result?.done).resolves.toBe('ok');
        expect(jest.getTimerCount()).toBe(timersBefore);
      },
    );

    // Cenário: a própria tarefa falha.
    // Objetivo: entregar o erro em `done` e soltar a trava.
    it('should release the lock when the limited task rejects', async () => {
      // Act
      const result = await service.runExclusiveWithin(LIMIT_MS, () =>
        Promise.reject(new Error('boom')),
      );

      // Assert
      await expect(result?.done).rejects.toThrow('boom');
      expect(service.isSaving()).toBe(false);
    });

    // Cenário: várias tarefas, com e sem limite, esperam a mesma trava.
    // Objetivo: todas rodam, nunca duas ao mesmo tempo.
    it('should never run two waiting tasks at once', async () => {
      // Arrange
      const holder = holdLock();
      let active = 0;
      let maxActive = 0;
      const task = jest.fn(async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await Promise.resolve();
        active -= 1;
      });
      const waiting = [
        service.runExclusiveWithin(LIMIT_MS, task).then((result) => result?.done),
        service.runExclusive(task),
        service.runExclusiveWithin(LIMIT_MS, task).then((result) => result?.done),
      ];

      // Act
      holder.finish();
      await Promise.all(waiting);

      // Assert
      expect(task).toHaveBeenCalledTimes(3);
      expect(maxActive).toBe(1);
    });
  });

  const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';

  const remoteChecklist = (answersJson: string, version: number): CloudChecklistDto => ({
    id: 9,
    schemaVersion: '1.0.0',
    language: 'pt-BR',
    answersJson,
    clientUpdatedAtUtc: '2026-12-01T10:00:00.000Z',
    version,
    status: 'InProgress',
    isComplete: false,
    completedAtUtc: null,
    isShareEnabled: false,
    shareToken: null,
    sharedAtUtc: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  });

  const startWithRemote = async (answers: Record<string, unknown>): Promise<void> => {
    loadRopeCatalog();
    authenticateInMemory(httpMock);
    service.start();
    const answersJson = JSON.stringify({ formatVersion: 3, answers });
    httpMock
      .expectOne(CURRENT_URL)
      .flush({ isSuccess: true, statusCode: 200, data: remoteChecklist(answersJson, 4) });
    await jest.advanceTimersByTimeAsync(0);
  };

  // Cenário: Usuário logado abre o preenchimento com a cópia on-line sem respostas e troca de modo.
  // Objetivo: Não excluir (nem reenviar) o checklist remoto só porque há zero respostas.
  it('should not delete the remote checklist when it has no answers, even after switching view mode', async () => {
    // Arrange
    await startWithRemote({});

    // Act
    await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);
    checklistState.setViewMode('classic');
    await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);
    window.dispatchEvent(new Event('pagehide'));
    await jest.advanceTimersByTimeAsync(0);

    // Assert
    httpMock.expectNone(CURRENT_URL);
    expect(service.remoteVersion()).toBe(4);
    expect(service.hasUnsavedChanges()).toBe(false);
    service.stop();
  });

  // Cenário: Usuário logado desmarca a única resposta salva.
  // Objetivo: Sincronizar o vazio com PUT versionado, sem DELETE.
  it('should upload an empty document with the expected version when the last answer is removed', async () => {
    // Arrange
    await startWithRemote({
      [fixtureUid('question', 'item_rope')]: {
        legacyId: 'item_rope',
        primaryScale: ChecklistScaleLevelType.Enjoy,
      },
    });
    expect(Object.keys(checklistState.answers())).toEqual(['item_rope']);

    // Act
    checklistState.clearItemAnswer('item_rope');
    await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);

    // Assert
    const put = httpMock.expectOne(CURRENT_URL);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body.expectedVersion).toBe(4);
    expect(JSON.parse(put.request.body.answersJson).answers).toEqual({});
    put.flush({
      isSuccess: true,
      statusCode: 200,
      data: remoteChecklist(put.request.body.answersJson, 5),
    });
    await jest.advanceTimersByTimeAsync(0);
    expect(service.remoteVersion()).toBe(5);
    service.stop();
  });

  describe('restore without a new account lookup', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';

    async function restoreAccount(): Promise<void> {
      authenticateInMemory(httpMock);
      loadRopeCatalog();
      const restore = service.restoreFromAutosave();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 4,
          schemaVersion: '2.0',
          language: 'pt-BR',
          answersJson: '{"item_rope":{"primaryScale":"favorite"}}',
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 2,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
      await restore;
    }

    // Cenário: há uma resposta ainda não enviada quando o autosave reinicia noutra tela.
    // Objetivo: ela continua pendente, em vez de ser dada como salva.
    it('should keep unsaved answers pending', async () => {
      // Arrange
      await restoreAccount();
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.HardLimit,
      });

      // Act
      const restored = await service.restoreFromAutosave();

      // Assert
      expect(restored).toBe(true);
      expect(service.hasUnsavedChanges()).toBe(true);
    });

    // Cenário: a memória já está salva quando o autosave reinicia.
    // Objetivo: nenhum PUT redundante.
    it('should not send a redundant PUT when memory is already saved', async () => {
      // Arrange
      jest.useFakeTimers();
      await restoreAccount();

      // Act
      service.start();
      TestBed.tick();
      await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);

      // Assert
      expect(service.hasUnsavedChanges()).toBe(false);
      httpMock.expectNone(CURRENT_URL);
      service.stop();
      jest.useRealTimers();
    });
  });

  describe('language reread on account change', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';

    /** Conta 42 com inglês salvo; o navegador segue sem escolha. */
    const saveEnglishForAnotherAccount = (): void => {
      const scope = TestBed.inject(StorageScopeService);
      scope.activate(42);
      TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).saveLanguage('en-US');
      scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
    };

    // Cenário: preenchimento sincronizado na conta e troca de escopo que muda o idioma.
    // Objetivo: nada fica pendente e nenhum PUT é enviado.
    it('should not mark the checklist as changed nor send it', async () => {
      // Arrange
      saveEnglishForAnotherAccount();
      authenticateInMemory(httpMock);
      loadRopeCatalog();
      const restore = service.restoreFromAutosave();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 4,
          schemaVersion: '2.0',
          language: 'pt-BR',
          answersJson: '{}',
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 2,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
      await restore;
      service.start();
      TestBed.tick();
      const previousLang = TestBed.inject(I18nService).currentLang();

      // Act
      TestBed.inject(StorageScopeService).activate(42);
      TestBed.tick();
      await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);

      // Assert
      expect([previousLang, TestBed.inject(I18nService).currentLang()]).toEqual(['pt-BR', 'en-US']);
      expect(service.hasUnsavedChanges()).toBe(false);
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: alteração ainda não salva quando o idioma é relido.
    // Objetivo: a pendência continua.
    it('should keep a pending change pending', () => {
      // Arrange
      saveEnglishForAnotherAccount();
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });

      // Act
      TestBed.inject(StorageScopeService).activate(42);

      // Assert
      expect(service.hasUnsavedChanges()).toBe(true);
    });
  });

  describe('account record: clear all and login upload', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';
    const COLLECTION_URL = 'https://api.example.test/api/v1/checklists';

    const dto = (answersJson: string, version: number): Record<string, unknown> => ({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 4,
        schemaVersion: '2.0',
        language: 'pt-BR',
        answersJson,
        clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
        version,
        createdAt: '2026-12-20T12:00:00.000Z',
        updatedAt: '2026-12-20T12:00:00.000Z',
      },
    });

    const answer = (scale: ChecklistScaleLevelType): void =>
      checklistState.setItemAnswer('item_rope', { primaryScale: scale });

    async function signedIn(): Promise<void> {
      authenticateInMemory(httpMock);
      loadRopeCatalog();
      const restore = service.restoreFromAutosave();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush(dto('{}', 2));
      await restore;
      service.start();
      TestBed.tick();
      answer(ChecklistScaleLevelType.Favorite);
    }

    const isDelete = { url: CURRENT_URL, method: 'DELETE' };
    const deleted = { isSuccess: true, statusCode: 200, data: true };

    // Cenário: "Limpar tudo" com o PUT das respostas ainda em voo.
    // Objetivo: o DELETE só sai depois dele, é o último efeito e a próxima gravação sai sem versão antiga.
    it('should delete only after the save in flight and send nothing else', async () => {
      // Arrange
      await signedIn();
      const saving = service.saveNow();
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);

      // Act
      const clearing = service.clearAutosave();
      await settle();
      httpMock.expectNone(isDelete);
      put.flush(dto(put.request.body.answersJson as string, 3));
      await settle();
      httpMock.expectOne(isDelete).flush(deleted);
      const cleared = await clearing;
      await saving;
      TestBed.tick();
      await jest.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_INTERVAL_MS);

      // Assert
      expect(cleared).toBe(true);
      expect(checklistState.answers()).toEqual({});
      expect(service.hasUnsavedChanges()).toBe(false);
      httpMock.expectNone(CURRENT_URL);
      answer(ChecklistScaleLevelType.Curious);
      const next = service.saveNow();
      await settle();
      const nextPut = httpMock.expectOne(CURRENT_URL);
      expect(nextPut.request.body.expectedVersion).toBeNull();
      expect(nextPut.request.body.versionType).toBe(0);
      nextPut.flush(dto(nextPut.request.body.answersJson as string, 1));
      await next;
    });

    // Cenário: "Limpar tudo" com um salvamento apenas agendado pelo debounce.
    // Objetivo: nada recria o registro depois da exclusão.
    it('should drop the scheduled save when clearing', async () => {
      // Arrange
      await signedIn();
      TestBed.tick();

      // Act
      const clearing = service.clearAutosave();
      httpMock.expectOne(isDelete).flush(deleted);
      await clearing;
      TestBed.tick();
      await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);

      // Assert
      expect(checklistState.answers()).toEqual({});
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: o DELETE falha e a pessoa tenta de novo.
    // Objetivo: nada é apagado nem anunciado como apagado, e a nova tentativa funciona.
    it('should keep the answers when the delete fails and allow a retry', async () => {
      // Arrange
      await signedIn();
      service.stop();

      // Act
      const first = service.clearAutosave();
      httpMock.expectOne(isDelete).flush({}, { status: 500, statusText: 'Server Error' });
      const firstResult = await first;
      const kept = Object.keys(checklistState.answers());
      await settle();
      const retry = service.clearAutosave();
      httpMock.expectOne(isDelete).flush(deleted);

      // Assert
      expect(firstResult).toBe(false);
      expect(kept).toEqual(['item_rope']);
      expect(await retry).toBe(true);
      expect(checklistState.answers()).toEqual({});
    });

    // Cenário: o PUT em voo nunca responde.
    // Objetivo: a limpeza não fica presa; avisa a falha sem excluir, para o DELETE nunca anteceder o PUT.
    it('should give up clearing when the save in flight never ends', async () => {
      // Arrange
      await signedIn();
      const saving = service.saveNow();
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);

      // Act
      const clearing = service.clearAutosave();
      await jest.advanceTimersByTimeAsync(CLEAR_WAIT_MS);
      const cleared = await clearing;

      // Assert
      expect(cleared).toBe(false);
      expect(Object.keys(checklistState.answers())).toEqual(['item_rope']);
      httpMock.expectNone(isDelete);
      put.flush(dto(put.request.body.answersJson as string, 3));
      await saving;
    });

    // Cenário: o DELETE nunca responde.
    // Objetivo: a limpeza termina como falha depois do limite.
    it('should report the failure when the delete never answers', async () => {
      // Arrange
      await signedIn();
      service.stop();

      // Act
      const clearing = service.clearAutosave();
      const request = httpMock.expectOne(isDelete);
      await jest.advanceTimersByTimeAsync(CLEAR_WAIT_MS);

      // Assert
      expect(await clearing).toBe(false);
      expect(request.cancelled).toBe(true);
      expect(Object.keys(checklistState.answers())).toEqual(['item_rope']);
    });

    // Cenário: a consulta à conta não responde.
    // Objetivo: termina como falha no limite e nada é enviado automaticamente sobre a conta desconhecida.
    it('should give up the restore and not upload over an unknown account', async () => {
      // Arrange
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      const restore = service.restoreFromAutosave();
      await settle();
      const request = httpMock.expectOne(CURRENT_URL);

      // Act
      await jest.advanceTimersByTimeAsync(ACCOUNT_WAIT_MS);
      await restore;
      answer(ChecklistScaleLevelType.Favorite);
      const saved = await service.saveIfDirty();

      // Assert
      expect(request.cancelled).toBe(true);
      expect(service.isRestoringRemote()).toBe(false);
      expect(service.hasAccountLoadFailed()).toBe(true);
      expect(saved).toBe(false);
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: "Limpar tudo" enquanto a conta ainda está sendo consultada.
    // Objetivo: o DELETE só sai depois da restauração e nada volta.
    it('should delete only after the account restore in flight', async () => {
      // Arrange
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      const restore = service.restoreFromAutosave();
      await settle();
      const request = httpMock.expectOne(CURRENT_URL);

      // Act
      const clearing = service.clearAutosave();
      await settle();
      httpMock.expectNone(isDelete);
      request.flush(dto('{"item_rope":{"primaryScale":"favorite"}}', 3));
      await restore;
      await settle();
      httpMock.expectOne(isDelete).flush(deleted);

      // Assert
      expect(await clearing).toBe(true);
      expect(checklistState.answers()).toEqual({});
    });

    /** Rascunho em memória enviado no login: a conta não tem registro e o PUT fica retido. */
    async function loginUploadInFlight(): Promise<{
      readonly syncing: Promise<boolean>;
      readonly shared: Promise<boolean>;
      readonly put: TestRequest;
    }> {
      loadRopeCatalog();
      answer(ChecklistScaleLevelType.Favorite);
      authenticateInMemory(httpMock);
      const syncing = service.syncOnSessionStarted();
      const shared = service.restoreFromAutosave();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await settle();
      return { syncing, shared, put: httpMock.expectOne(CURRENT_URL) };
    }

    // Cenário: a pessoa muda uma resposta enquanto o PUT do login está em voo (restauração compartilhada).
    // Objetivo: só o enviado conta como salvo; a mudança é reenviada sozinha.
    it('should keep an edit made during the login upload pending and resend it', async () => {
      // Arrange
      const { syncing, shared, put } = await loginUploadInFlight();
      service.start();
      answer(ChecklistScaleLevelType.HardLimit);

      // Act
      put.flush(dto(put.request.body.answersJson as string, 1));
      await syncing;
      await shared;
      const pending = service.hasUnsavedChanges();
      TestBed.tick();
      await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);
      const resend = httpMock.expectOne(CURRENT_URL);
      resend.flush(dto(resend.request.body.answersJson as string, 2));
      await settle();

      // Assert
      expect(pending).toBe(true);
      expect(resend.request.body.expectedVersion).toBe(1);
      expect(resend.request.body.answersJson).not.toBe(put.request.body.answersJson);
      expect(service.hasUnsavedChanges()).toBe(false);
    });

    // Cenário: o PUT do login termina sem nenhuma mudança no meio.
    // Objetivo: fica salvo, sem PUT redundante.
    it('should treat the login upload as saved when nothing changed', async () => {
      // Arrange
      const { syncing, shared, put } = await loginUploadInFlight();
      service.start();

      // Act
      put.flush(dto(put.request.body.answersJson as string, 1));
      await syncing;
      await shared;
      TestBed.tick();
      await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);

      // Assert
      expect(service.hasUnsavedChanges()).toBe(false);
      httpMock.expectNone(CURRENT_URL);
      httpMock.expectNone(COLLECTION_URL);
    });

    // Cenário: a resposta muda enquanto a conta, com o mesmo conteúdo do rascunho, ainda está sendo consultada.
    // Objetivo: a comparação não marca a mudança como salva.
    it('should keep an edit made during an equal content lookup pending', async () => {
      // Arrange
      loadRopeCatalog();
      answer(ChecklistScaleLevelType.Favorite);
      authenticateInMemory(httpMock);
      const syncing = service.syncOnSessionStarted();
      await settle();

      // Act
      answer(ChecklistScaleLevelType.HardLimit);
      httpMock.expectOne(CURRENT_URL).flush(dto('{"item_rope":{"primaryScale":"favorite"}}', 3));
      await syncing;

      // Assert
      expect(service.hasUnsavedChanges()).toBe(true);
    });
  });

  describe('session boundaries and unknown account', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';
    const ACCOUNT_A = '{"item_rope":{"primaryScale":"favorite"}}';
    const ACCOUNT_B = '{"item_rope":{"primaryScale":"hard_limit"}}';

    const dto = (answersJson: string, version: number): Record<string, unknown> => ({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 4,
        schemaVersion: '2.0',
        language: 'pt-BR',
        answersJson,
        clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
        version,
        createdAt: '2026-12-20T12:00:00.000Z',
        updatedAt: '2026-12-20T12:00:00.000Z',
      },
    });
    const answer = (scale: ChecklistScaleLevelType): void =>
      checklistState.setItemAnswer('item_rope', { primaryScale: scale });
    /** Mesmo caminho das telas de saída: limpa os caches e encerra a sessão. */
    const logout = (): void => {
      service.handleLogoutCleanup();
      TestBed.inject(AuthService).clearSession();
    };
    const savedVersion = (): number | null => service.remoteVersion();

    // Cenário: a pessoa sai (ou exclui a conta) com a consulta à conta em curso.
    // Objetivo: nada da conta chega à memória nem aos sinais, e nada é enviado.
    it('should discard an account lookup that ends after the logout', async () => {
      // Arrange
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      const restore = service.restoreFromAutosave();
      await settle();
      const request = httpMock.expectOne(CURRENT_URL);

      // Act
      logout();
      request.flush(dto(ACCOUNT_A, 3));
      const restored = await restore;

      // Assert
      expect(restored).toBe(false);
      expect(checklistState.answers()).toEqual({});
      expect(savedVersion()).toBeNull();
      expect(service.isRestoringRemote()).toBe(false);
      expect(service.hasAccountLoadFailed()).toBe(false);
      expect(localStorage.getItem(GUEST_DRAFT_KEY)).toBeNull();
    });

    // Cenário: outra conta entra enquanto a consulta da anterior ainda não respondeu.
    // Objetivo: a segunda faz o próprio GET e só os dados dela são aplicados.
    it('should not share the lookup of the previous session', async () => {
      // Arrange
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      const first = service.restoreFromAutosave();
      await settle();
      const firstRequest = httpMock.expectOne(CURRENT_URL);
      logout();
      authenticateInMemory(httpMock);

      // Act
      const second = service.syncOnSessionStarted();
      await settle();
      const secondRequest = httpMock.expectOne(CURRENT_URL);
      firstRequest.flush(dto(ACCOUNT_A, 7));
      await first;
      const stillRestoring = service.isRestoringRemote();
      secondRequest.flush(dto(ACCOUNT_B, 2));
      await second;

      // Assert
      expect(stillRestoring).toBe(true);
      expect(savedVersion()).toBe(2);
      expect(checklistState.answers()['item_rope']?.primaryScale).toBe(
        ChecklistScaleLevelType.HardLimit,
      );
    });

    // Cenário: a sessão termina com o diálogo de conflito aberto e ele é respondido depois.
    // Objetivo: nem o rascunho nem a conta são aplicados ou enviados.
    it('should ignore a conflict answered after the logout', async () => {
      // Arrange
      loadRopeCatalog();
      answer(ChecklistScaleLevelType.Curious);
      authenticateInMemory(httpMock);
      const choice = new Subject<boolean>();
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm').mockReturnValue(choice);
      const syncing = service.syncOnSessionStarted();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush(dto(ACCOUNT_A, 3));
      await settle();

      // Act
      logout();
      choice.next(false);
      choice.complete();
      await syncing;

      // Assert
      expect(confirmSpy).toHaveBeenCalledTimes(1);
      expect(checklistState.answers()).toEqual({});
      expect(savedVersion()).toBeNull();
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: um PUT comum está em voo no logout e a resposta (sucesso ou 409) chega depois.
    // Objetivo: não grava versão, não marca erro, não abre diálogo nem recarrega.
    it.each([200, 409])(
      'should ignore the save response %s that arrives after the logout',
      async (status) => {
        // Arrange
        loadRopeCatalog();
        authenticateInMemory(httpMock);
        markAccountConsulted();
        answer(ChecklistScaleLevelType.Favorite);
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(true));
        const saving = service.saveNow();
        await settle();
        const put = httpMock.expectOne(CURRENT_URL);

        // Act
        logout();
        if (status === 200) {
          put.flush(dto(ACCOUNT_A, 9));
        } else {
          put.flush({}, { status, statusText: 'Conflict' });
        }
        const saved = await saving;

        // Assert
        expect(saved).toBe(false);
        expect(savedVersion()).toBeNull();
        expect(service.syncError()).toBe(false);
        expect(confirmSpy).not.toHaveBeenCalled();
        httpMock.expectNone(CURRENT_URL);
      },
    );

    // Cenário: visitante com respostas entra, a consulta falha e o "Salvar" da exportação é acionado.
    // Objetivo: nenhum PUT sem versão, erro visível e nada marcado como salvo; depois de reconsultar, o envio sai.
    it('should not upload over an account that could not be loaded', async () => {
      // Arrange
      loadRopeCatalog();
      answer(ChecklistScaleLevelType.Favorite);
      authenticateInMemory(httpMock);
      const syncing = service.syncOnSessionStarted();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
      await syncing;

      // Act
      const saved = await service.saveNow();
      httpMock.expectNone(CURRENT_URL);
      const failedError = service.syncError();
      const pending = service.hasUnsavedChanges();
      const retry = service.restoreFromAutosave();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush(dto(ACCOUNT_A, 3));
      await retry;

      // Assert
      expect(saved).toBe(false);
      expect(failedError).toBe(true);
      expect(pending).toBe(true);
      expect(service.syncError()).toBe(false);
      expect(savedVersion()).toBe(3);
    });
  });
  describe('answers belong to one account', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';
    const OTHER_USER: AuthUser = { ...MOCK_AUTH_USER, id: 9, login: 'other.kink' };
    const answer = (): void =>
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    const currentScale = (): ChecklistScaleLevelType | undefined =>
      checklistState.answers()['item_rope']?.primaryScale;
    /** A sessão expira: o refresh é recusado e nada da saída comum é executado. */
    const expire = (): void => TestBed.inject(AuthService).clearSession();
    const dto = (answersJson: string): Record<string, unknown> => ({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 4,
        schemaVersion: '2.0',
        language: 'pt-BR',
        answersJson,
        clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
        version: 2,
        createdAt: '2026-12-20T12:00:00.000Z',
        updatedAt: '2026-12-20T12:00:00.000Z',
      },
    });

    /** A conta vazia tenta criar o primeiro registro; recusado, a tela segue vazia. */
    const refuseFirstRecord = (): void =>
      httpMock
        .expectOne('https://api.example.test/api/v1/checklists')
        .flush({}, { status: 500, statusText: 'Server Error' });

    /** Conta A responde, a sessão expira e o rascunho cifrado é gravado; depois a página é recarregada. */
    async function expireAndReload(): Promise<void> {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      answer();
      expire();
      await service.saveNow();
      await settle();
      expect(localStorage.getItem(ACCOUNT_DRAFT_KEY)).not.toBeNull();
      service.stop();
      TestBed.resetTestingModule();
      configureAutosaveModule();
      loadRopeCatalog();
    }

    // Cenário: a sessão de A expira e B, com a conta vazia, entra na mesma aba.
    // Objetivo: as respostas de A somem antes de qualquer tela e nada delas é enviado.
    it('should drop the previous answers before another account with no record is shown', async () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      answer();
      expire();

      authenticateInMemory(httpMock, OTHER_USER);
      const answersOnEntry = checklistState.answers();
      const syncing = service.syncOnSessionStarted();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await settle();
      refuseFirstRecord();
      await syncing;

      expect(answersOnEntry).toEqual({});
      expect(checklistState.answers()).toEqual({});
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: B entra depois de A e tem respostas na conta.
    // Objetivo: não há conflito com as de A; valem as de B.
    it('should not compare the previous answers with another account record', async () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      answer();
      expire();
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm');

      authenticateInMemory(httpMock, OTHER_USER);
      const syncing = service.syncOnSessionStarted();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush(dto('{"item_rope":{"primaryScale":"hard_limit"}}'));
      await syncing;

      expect(confirmSpy).not.toHaveBeenCalled();
      expect(currentScale()).toBe(ChecklistScaleLevelType.HardLimit);
    });

    // Cenário: a sessão de A expira e a própria A entra de novo.
    // Objetivo: o trabalho ainda não enviado é preservado.
    it('should keep the unsent answers when the same account returns', () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      answer();
      expire();

      authenticateInMemory(httpMock);

      expect(currentScale()).toBe(ChecklistScaleLevelType.Favorite);
    });

    // Cenário: visitante responde e entra na conta.
    // Objetivo: o fluxo atual continua: as respostas vão para a conta de quem entra.
    it('should keep guest answers for the account that signs in', async () => {
      loadRopeCatalog();
      answer();

      authenticateInMemory(httpMock);
      const syncing = service.syncOnSessionStarted();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush(dto(put.request.body.answersJson));
      await syncing;

      expect(currentScale()).toBe(ChecklistScaleLevelType.Favorite);
    });

    // Cenário: rascunho cifrado de A, F5 e login de B.
    // Objetivo: o rascunho de A não é exibido, comparado nem enviado, e continua guardado para A.
    it('should keep the stored draft of another account hidden after a reload', async () => {
      await expireAndReload();
      const stored = localStorage.getItem(ACCOUNT_DRAFT_KEY);

      authenticateInMemory(httpMock, OTHER_USER);
      const syncing = service.syncOnSessionStarted();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await settle();
      refuseFirstRecord();
      await syncing;

      expect(checklistState.answers()).toEqual({});
      expect(localStorage.getItem(ACCOUNT_DRAFT_KEY)).toBe(stored);
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: a sessão de A expira e a página é recarregada sem sessão.
    // Objetivo: o visitante não vê o rascunho de A, que continua guardado.
    it('should not show the account draft to the visitor after a reload', async () => {
      await expireAndReload();

      const restored = await service.restoreFromAutosave();
      await settle();

      expect(restored).toBe(false);
      expect(checklistState.answers()).toEqual({});
      expect(localStorage.getItem(ACCOUNT_DRAFT_KEY)).not.toBeNull();
    });

    // Cenário: "Salvar" acionado enquanto a conta ainda está sendo consultada.
    // Objetivo: nada é enviado antes de se saber o que a conta tem.
    it('should not upload while the account lookup is running', async () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      answer();
      const restore = service.restoreFromAutosave();
      await settle();
      const lookup = httpMock.expectOne(CURRENT_URL);

      const saved = service.saveNow();
      await settle();
      const uploads = httpMock.match((request) => request.method === 'PUT');
      lookup.flush({}, { status: 500, statusText: 'Server Error' });
      await restore;

      expect(uploads).toHaveLength(0);
      expect(await saved).toBe(false);
    });

    // Cenário: "Limpar tudo" esperando a consulta quando a sessão termina.
    // Objetivo: a espera termina sem excluir nada, sem aguardar o limite de tempo.
    it('should stop waiting to clear when the session changes', async () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      void service.restoreFromAutosave();
      await settle();
      const lookup = httpMock.expectOne(CURRENT_URL);
      const runSpy = jest.spyOn(service, 'runExclusive');
      let cleared: boolean | undefined;
      const clearing = service.clearAutosave().then((result) => (cleared = result));
      await settle();

      expire();
      lookup.flush({}, { status: 404, statusText: 'Not Found' });
      await settle();

      expect(cleared).toBe(false);
      expect(runSpy).not.toHaveBeenCalled();
      httpMock.expectNone(CURRENT_URL);
      await clearing;
    });
  });
  describe('account never consulted in this session', () => {
    const API = 'https://api.example.test/api/v1';
    const CURRENT_URL = `${API}/checklists/current`;
    const answer = (scale = ChecklistScaleLevelType.Favorite): void =>
      checklistState.setItemAnswer('item_rope', { primaryScale: scale });
    const currentScale = (): ChecklistScaleLevelType | undefined =>
      checklistState.answers()['item_rope']?.primaryScale;
    const envelope = (data: unknown): Record<string, unknown> => ({
      isSuccess: true,
      statusCode: 200,
      data,
    });
    const record = (answersJson: string, version: number): Record<string, unknown> =>
      envelope({
        id: 4,
        schemaVersion: '2.0',
        language: 'pt-BR',
        answersJson,
        clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
        version,
        createdAt: '2026-12-20T12:00:00.000Z',
        updatedAt: '2026-12-20T12:00:00.000Z',
      });
    /** A sessão chega pelo cookie, depois de o app já ter aberto como visitante. */
    const restoreSession = (): void => {
      TestBed.inject(AuthService).refreshAccessToken().subscribe();
      httpMock.expectOne(`${API}/auth/refresh`).flush(
        envelope({
          user: MOCK_AUTH_USER,
          accessToken: 'jwt-restored',
          expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
        }),
      );
    };
    const openAsGuest = async (): Promise<void> => {
      loadRopeCatalog();
      service.start();
      await settle();
    };
    const uploads = (): TestRequest[] => httpMock.match((request) => request.method === 'PUT');

    // Cenário: a sessão chega depois do start() como visitante, com uma resposta já dada e outra na conta.
    // Objetivo: consultar antes de qualquer envio e perguntar; a conta fica intacta.
    it('should reconcile with the account when the session arrives after the guest start', async () => {
      await openAsGuest();
      answer();
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(true));

      restoreSession();
      await settle();
      const early = uploads();
      httpMock
        .expectOne(CURRENT_URL)
        .flush(record('{"item_rope":{"primaryScale":"hard_limit"}}', 7));
      await settle();
      jest.advanceTimersByTime(DEFAULT_ONLINE_DEBOUNCE_MS);
      await settle();

      expect(early).toHaveLength(0);
      expect(confirmSpy).toHaveBeenCalledTimes(1);
      expect(currentScale()).toBe(ChecklistScaleLevelType.HardLimit);
      expect(uploads()).toHaveLength(0);
    });

    // Cenário: a sessão chega tarde e a conta está vazia.
    // Objetivo: a resposta dada antes é enviada, depois da consulta.
    it('should upload the earlier answer only after finding the account empty', async () => {
      await openAsGuest();
      answer();

      restoreSession();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);

      expect(put.request.method).toBe('PUT');
      expect(put.request.body.answersJson).toContain('"primaryScale":5');
      put.flush(record(put.request.body.answersJson, 1));
      await settle();
    });

    // Cenário: conta online sem consulta concluída.
    // Objetivo: nenhum caminho envia: salvar, forçar, automático, saída da página e subida de edição.
    it('should refuse every upload before the account is consulted', async () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      service.setEnabled(true);
      answer();

      const results = [
        await service.saveNow(),
        await service.saveNow({ forceOverwrite: true }),
        await service.saveIfDirty(),
      ];
      window.dispatchEvent(new Event('pagehide'));
      const upgraded = await TestBed.inject(ChecklistCloudAutosaveService).upgradeEditionOnCloud();
      await settle();

      expect(results).toEqual([false, false, false]);
      expect(upgraded).toBeNull();
      expect(uploads()).toHaveLength(0);
    });

    // Cenário: a mesma pessoa entra de novo depois da expiração, sem tela que sincronize.
    // Objetivo: a consulta da sessão anterior não vale: nada é enviado e restaurar consulta de novo.
    it('should not reuse the lookup of an earlier session', async () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      const first = service.restoreFromAutosave();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush(record('{}', 2));
      await first;
      TestBed.inject(AuthService).clearSession();
      authenticateInMemory(httpMock);
      answer();

      const saved = await service.saveNow();
      const second = service.restoreFromAutosave();
      await settle();

      expect(saved).toBe(false);
      httpMock.expectOne((request) => request.method === 'GET' && request.url === CURRENT_URL);
      void second;
    });

    // Cenário: conta nova: sem registro, cria o primeiro e a pessoa responde.
    // Objetivo: o salvamento continua funcionando.
    it('should keep saving the first checklist of a new account', async () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      const restore = service.restoreFromAutosave();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await settle();
      httpMock
        .expectOne(`${API}/checklists`)
        .flush({}, { status: 500, statusText: 'Server Error' });
      await restore;
      answer();

      const saving = service.saveNow();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush(record('{}', 1));

      expect(await saving).toBe(true);
    });

    // Cenário: "Iniciar novo" adota a versão do registro que acabou de criar.
    // Objetivo: conta como consulta: a primeira gravação sai.
    it('should save after adopting the version of a new checklist', async () => {
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      await service.clearLocalOnly();
      TestBed.inject(ChecklistCloudAutosaveService).adoptStartedVersion(3);
      answer();

      const saving = service.saveNow();
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush(record('{}', 4));

      expect(put.request.body.expectedVersion).toBe(3);
      expect(await saving).toBe(true);
    });

    // Cenário: F5 com uma aba (sessão antes da tela) e login comum depois de abrir como visitante.
    // Objetivo: uma consulta só no primeiro; no login, quem sincroniza é a tela de login.
    it('should consult once when the session precedes the screen and never on a plain login', async () => {
      restoreSession();
      await openAsGuest();
      httpMock.expectOne(CURRENT_URL).flush(record('{}', 1));
      await settle();
      TestBed.inject(AuthService).clearSession();
      service.handleLogoutCleanup();

      await openAsGuest();
      authenticateInMemory(httpMock);
      await settle();

      httpMock.expectNone((request) => request.method === 'GET' && request.url === CURRENT_URL);
    });
  });

  describe('next autosave instant', () => {
    const INTERVAL_MS = 42_000;
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';

    const remaining = (): number => service.nextAutosaveAt()! - Date.now();

    const answer = (scale: ChecklistScaleLevelType): void => {
      checklistState.setItemAnswer('item_rope', { primaryScale: scale });
      TestBed.tick();
    };

    const spyOnLocalWrites = (): jest.SpyInstance =>
      jest.spyOn(TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN), 'setEncrypted');

    const flushPut = (): void => {
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 1,
          schemaVersion: '2.0',
          language: 'pt-BR',
          answersJson: put.request.body.answersJson,
          clientUpdatedAtUtc: '2026-12-26T12:00:00.000Z',
          version: 1,
          createdAt: '2026-12-26T12:00:00.000Z',
          updatedAt: '2026-12-26T12:00:00.000Z',
        },
      });
    };

    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.overrideProvider(CHECKLIST_AUTOSAVE_INTERVAL_MS, { useValue: INTERVAL_MS });
      configureAutosaveModule();
    });

    // Cenário: salvamento automático parado, iniciado, desligado e religado.
    // Objetivo: o instante vem do token, some quando parado e a contagem recomeça ao religar.
    it('should count from the token and restart when autosave is turned back on', async () => {
      // Arrange
      expect(service.nextAutosaveAt()).toBeNull();

      // Act
      service.start();

      // Assert
      expect(remaining()).toBe(INTERVAL_MS);

      // Act
      await jest.advanceTimersByTimeAsync(10_000);
      service.setEnabled(false);

      // Assert
      expect(service.nextAutosaveAt()).toBeNull();

      // Act
      service.setEnabled(true);

      // Assert
      expect(remaining()).toBe(INTERVAL_MS);
    });

    // Cenário: nada a salvar quando a contagem chega a zero.
    // Objetivo: recomeça sem gravar e sem mudar "Salvo às".
    it('should start over without saving when nothing changed', async () => {
      // Arrange
      const writes = spyOnLocalWrites();
      service.start();

      // Act
      await jest.advanceTimersByTimeAsync(INTERVAL_MS);

      // Assert
      expect(remaining()).toBe(INTERVAL_MS);
      expect(writes).not.toHaveBeenCalled();
      expect(service.lastAutosavedAt()).toBeNull();
    });

    // Cenário: salvamento manual no meio do intervalo.
    // Objetivo: sem contagem durante a gravação; o intervalo recomeça e não há gravação a mais.
    it('should restart the interval after a manual save', async () => {
      // Arrange
      const writes = spyOnLocalWrites();
      service.start();
      await jest.advanceTimersByTimeAsync(30_000);
      answer(ChecklistScaleLevelType.Enjoy);

      // Act
      const saving = service.saveNow();

      // Assert
      expect(service.nextAutosaveAt()).toBeNull();

      // Act
      expect(await saving).toBe(true);

      // Assert
      expect(remaining()).toBe(INTERVAL_MS);
      await jest.advanceTimersByTimeAsync(INTERVAL_MS - 1);
      expect(remaining()).toBe(1);
      expect(writes).toHaveBeenCalledTimes(1);
    });

    // Cenário: a gravação automática falha e a seguinte funciona.
    // Objetivo: a falha não para o ciclo, e o sucesso recomeça a contagem.
    it('should keep the cycle after a failed save and restart after an automatic one', async () => {
      // Arrange
      const save = jest
        .spyOn(TestBed.inject(ChecklistLocalAutosaveService), 'save')
        .mockResolvedValueOnce({ saved: false, savedAt: null })
        .mockResolvedValue({ saved: true, savedAt: '2026-12-26T12:00:00.000Z' });
      service.start();
      answer(ChecklistScaleLevelType.Enjoy);

      // Act
      await jest.advanceTimersByTimeAsync(INTERVAL_MS);

      // Assert
      expect(remaining()).toBe(INTERVAL_MS);
      expect(service.hasUnsavedChanges()).toBe(true);
      expect(service.lastAutosavedAt()).toBeNull();

      // Act
      await jest.advanceTimersByTimeAsync(INTERVAL_MS);

      // Assert
      expect(save).toHaveBeenCalledTimes(2);
      expect(remaining()).toBe(INTERVAL_MS);
      expect(service.hasUnsavedChanges()).toBe(false);
    });

    // Cenário: com login, uma alteração agenda o debounce on-line.
    // Objetivo: a contagem cai para o debounce e volta ao intervalo depois do envio, com um único PUT.
    it('should fall to the online debounce and return to the interval', async () => {
      // Arrange
      loadRopeCatalog();
      authenticateInMemory(httpMock);
      markAccountConsulted();
      // Só os timers: `start()` consultaria a conta, que não é o alvo aqui.
      service.setEnabled(true);
      TestBed.tick();
      expect(remaining()).toBe(INTERVAL_MS);

      // Act
      answer(ChecklistScaleLevelType.Favorite);

      // Assert
      expect(remaining()).toBe(DEFAULT_ONLINE_DEBOUNCE_MS);

      // Act
      await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);
      flushPut();
      await settle();
      TestBed.tick();

      // Assert
      expect(remaining()).toBe(INTERVAL_MS);
      expect(service.hasUnsavedChanges()).toBe(false);
      await jest.advanceTimersByTimeAsync(INTERVAL_MS);
      httpMock.expectNone(CURRENT_URL);
    });
  });

  describe('timers follow the toggle while the fill screen is open', () => {
    const openScreen = (): DestroyRef & { destroy: () => void } => {
      const callbacks: (() => void)[] = [];
      const destroyRef = {
        onDestroy: (callback: () => void) => {
          callbacks.push(callback);
          return () => undefined;
        },
        destroy: () => callbacks.forEach((callback) => callback()),
      } as unknown as DestroyRef & { destroy: () => void };
      service.start(destroyRef);
      TestBed.tick();
      return destroyRef;
    };

    const login = (): void => {
      authenticateInMemory(httpMock);
      TestBed.tick();
    };

    const expireSession = (): void => {
      TestBed.inject(AuthService).clearSession();
      TestBed.tick();
    };

    const storeAccountToggle = (enabled: boolean): void => {
      TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).set(
        ACCOUNT_ONLINE_ENABLED_KEY,
        enabled,
        undefined,
        'local',
      );
    };

    const disableAsGuest = (): void => {
      service.setEnabled(false);
      TestBed.tick();
    };

    // Cenário: visitante com o botão desligado entra numa conta que o tem ligado, com o preenchimento aberto.
    // Objetivo: o ciclo começa, sem nenhum envio antes de haver alteração.
    it('should start the timers when the account has autosave on', () => {
      // Arrange
      disableAsGuest();
      openScreen();
      expect(service.isRunning()).toBe(false);

      // Act
      login();

      // Assert
      expect(service.isRunning()).toBe(true);
      expect(service.nextAutosaveAt()).not.toBeNull();
      httpMock.expectNone('https://api.example.test/api/v1/checklists/current');
    });

    // Cenário: visitante com o botão ligado entra numa conta que o tem desligado.
    // Objetivo: o ciclo para; quando a sessão expira, volta com o estado do visitante.
    it('should stop for an account with autosave off and resume when the session ends', () => {
      // Arrange
      storeAccountToggle(false);
      openScreen();

      // Act
      login();

      // Assert
      expect(service.isRunning()).toBe(false);
      expect(service.nextAutosaveAt()).toBeNull();

      // Act
      expireSession();

      // Assert
      expect(service.isRunning()).toBe(true);
      expect(service.nextAutosaveAt()).not.toBeNull();
    });

    // Cenário: a sessão termina pelo "Sair" com o preenchimento aberto.
    // Objetivo: a limpeza não deixa o botão ligado com o ciclo parado.
    it('should resume after the logout cleanup', () => {
      // Arrange
      openScreen();
      login();

      // Act
      service.handleLogoutCleanup();
      expireSession();

      // Assert
      expect(service.isEnabled()).toBe(true);
      expect(service.isRunning()).toBe(true);
    });

    // Cenário: várias trocas de sessão com a tela aberta.
    // Objetivo: nunca mais de um intervalo nem de um listener de pagehide ativos.
    it('should not duplicate the interval or the pagehide listener across sessions', () => {
      // Arrange
      const addSpy = jest.spyOn(window, 'addEventListener');
      const removeSpy = jest.spyOn(window, 'removeEventListener');
      const setSpy = jest.spyOn(globalThis, 'setInterval');
      const clearSpy = jest.spyOn(globalThis, 'clearInterval');
      const pageHideCount = (spy: jest.SpyInstance): number =>
        spy.mock.calls.filter(([type]) => type === 'pagehide').length;
      storeAccountToggle(false);
      openScreen();

      // Act
      login();
      expireSession();
      login();
      expireSession();

      // Assert
      expect(pageHideCount(addSpy) - pageHideCount(removeSpy)).toBe(1);
      expect(setSpy.mock.calls.length - clearSpy.mock.calls.length).toBe(1);
    });

    // Cenário: login sem o preenchimento aberto (dashboard) ou depois de a tela ser destruída.
    // Objetivo: nenhum timer é iniciado.
    it('should not start any timer without an open fill screen', () => {
      // Arrange
      disableAsGuest();

      // Act
      login();

      // Assert
      expect(service.isRunning()).toBe(false);

      // Arrange
      expireSession();
      openScreen().destroy();

      // Act
      login();

      // Assert
      expect(service.isRunning()).toBe(false);
    });
  });
});
