import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, DestroyRef, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { AuthUser, CloudChecklistDto } from '../models';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { buildGroup, buildSchema, fixtureUid } from '../testing/checklist-schema.fixtures';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistStateService } from './checklist-state.service';
import {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
  CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
  ChecklistAutosaveService,
  DEFAULT_AUTOSAVE_INTERVAL_MS,
  DEFAULT_ONLINE_DEBOUNCE_MS,
} from './checklist-autosave.service';
import { CRYPTO_KEY_STORE_TOKEN, ICryptoKeyStore } from './crypto-key-store.service';
import { CryptoService, SESSION_CRYPTO_KEY_STORAGE } from './crypto.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';
import { ChecklistQuestionType, ChecklistScaleLevelType } from '../models/enums';
import { settle } from '../testing/settle';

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

function authenticateInMemory(httpMock: HttpTestingController): void {
  const authService = TestBed.inject(AuthService);
  authService.login({ loginOrEmail: MOCK_AUTH_USER.login, password: 'Strong@123' }).subscribe();
  httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
    isSuccess: true,
    statusCode: 200,
    data: {
      user: MOCK_AUTH_USER,
      accessToken: 'jwt-online-token',
      expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
    },
  });
}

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
      deleteKey: jest.fn(async () => {
        persistedStoreKey = null;
      }),
    };
    configureAutosaveModule();
  });

  afterEach(async () => {
    service.stop();
    await cryptoService.resetSessionKey();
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

    const rawEncrypted = localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY);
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
    restoredCrypto.resetSessionKey();
  });

  // Cenário: Nova sessão sem a chave anterior (simulada com resetSessionKey).
  // Objetivo: Falhar de forma segura na descriptografia, remover o blob ilegível e não lançar exceção.
  it('should return false and remove unreadable autosave blob when session key is rotated', async () => {
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    expect(await service.saveNow()).toBe(true);
    expect(localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY)).not.toBeNull();

    // Simula fechamento/abertura de sessão gerando nova chave de sessão
    cryptoService.resetSessionKey();
    checklistState.resetAllAnswers();

    const restored = await service.restoreFromAutosave();
    expect(restored).toBe(false);
    expect(checklistState.answers()).toEqual({});
    expect(localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY)).toBeNull();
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
    expect(localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY)).toBeNull();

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
    expect(repo.get<boolean>(CHECKLIST_AUTOSAVE_ENABLED_KEY, 'local')).toBe(false);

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
    expect(repo.get<boolean>(CHECKLIST_AUTOSAVE_ENABLED_KEY, 'local')).toBe(true);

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
    expect(localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY)).toBeNull();

    // Limpar tudo dispara DELETE /api/v1/checklists/current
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

    service.setEnabled(false);
    expect(service.isEnabled()).toBe(false);
    expect(localStorage.getItem(CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY)).toBe('false');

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
    expect(localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY)).not.toBeNull();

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
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    const migratePut = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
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
    expect(localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY)).toBeNull();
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

    // 4. Logout limpa respostas da memória, versão remota, rascunhos, chave e sessionStorage
    sessionStorage.setItem('temp_session_entry', 'sensitive');
    const resetKeySpy = jest.spyOn(cryptoService, 'resetSessionKey');
    service.handleLogoutCleanup();
    expect(checklistState.answers()).toEqual({});
    expect(service.remoteVersion()).toBeNull();
    expect(service.lastAutosavedAt()).toBeNull();
    expect(localStorage.getItem(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY)).toBeNull();
    expect(sessionStorage.getItem('temp_session_entry')).toBeNull();
    expect(resetKeySpy).toHaveBeenCalled();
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
});
