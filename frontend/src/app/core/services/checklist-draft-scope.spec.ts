import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { AuthUser, ItemResponseValue } from '../models';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../models/enums';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_DECLINED_GUEST_DRAFT_KEY,
  CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
  SESSION_HINT_STORAGE_KEY,
  STORAGE_SCOPE_HINT_KEY,
  USER_PROFILE_ENCRYPTED_CACHE_KEY,
} from '../storage/storage-keys.constants';
import { buildGroup, buildSchema } from '../testing/checklist-schema.fixtures';
import { settle } from '../testing/settle';
import { AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';
import { ChecklistAutosaveService } from './checklist-autosave.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistCloudAutosaveService } from './checklist-cloud-autosave.service';
import {
  CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
  ChecklistEncryptedAutosavePayload,
  ChecklistLocalAutosaveService,
} from './checklist-local-autosave.service';
import { ChecklistStateService } from './checklist-state.service';
import { CRYPTO_KEY_STORE_TOKEN, ICryptoKeyStore } from './crypto-key-store.service';
import { CryptoService, SESSION_CRYPTO_KEY_STORAGE } from './crypto.service';
import { CHECKLIST_STORAGE_KEY } from './local-storage-persistence.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';

const API = 'https://api.example.test/api/v1';
const CURRENT_URL = `${API}/checklists/current`;

const draftKey = (userId: number | null): string =>
  resolveScopedStorageKey(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, userId);
const stateKey = (userId: number | null): string =>
  resolveScopedStorageKey(CHECKLIST_STORAGE_KEY, userId);

const user = (id: number): AuthUser => ({
  id,
  login: `user-${id}`,
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
});

const ROPE_CATALOG = buildSchema({
  groups: [buildGroup({ id: 'g_rope', items: [{ id: 'item_rope' }] })],
});

const OLD = '2026-12-01T10:00:00.000Z';
const NEW = '2026-12-20T10:00:00.000Z';

describe('encrypted draft, navigation and autosave flags by account', () => {
  let storedKey: CryptoKey | null = null;
  const keyStore: ICryptoKeyStore = {
    getKey: async () => storedKey,
    saveKey: async (key: CryptoKey) => {
      storedKey = key;
    },
  };

  let service: ChecklistAutosaveService;
  let local: ChecklistLocalAutosaveService;
  let state: ChecklistStateService;
  let auth: AuthService;
  let http: HttpTestingController;

  /** Monta a aplicação; chamada de novo, equivale a recarregar a página. */
  const boot = (): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: CRYPTO_KEY_STORE_TOKEN, useValue: keyStore },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: { kind: 'static', load: () => of(ROPE_CATALOG) },
          multi: true,
        },
      ],
    });
    service = TestBed.inject(ChecklistAutosaveService);
    local = TestBed.inject(ChecklistLocalAutosaveService);
    state = TestBed.inject(ChecklistStateService);
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(ChecklistCatalogService).load({ version: '2.0', source: 'static' }).subscribe();
  };

  const login = (id: number): void => {
    auth.login({ loginOrEmail: `user-${id}`, password: 'Strong@123' }).subscribe();
    http.expectOne(`${API}/auth/login`).flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: user(id),
        accessToken: 'token',
        expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
      },
    });
  };

  /** A sessão é recusada e nada da saída comum roda. */
  const expire = (): void => auth.clearSession();

  const answer = (scale: ChecklistScaleLevelType): void =>
    state.setItemAnswer('item_rope', { primaryScale: scale });
  const scaleInMemory = (): ChecklistScaleLevelType | undefined =>
    state.answers()['item_rope']?.primaryScale;

  const putDraft = async (
    key: string,
    scale: ChecklistScaleLevelType,
    savedAt: string,
    ownerAccountId?: number,
  ): Promise<void> => {
    const payload: ChecklistEncryptedAutosavePayload = {
      schemaVersion: '3.1',
      savedAt,
      language: 'pt-BR',
      activeCategoryIndex: 0,
      ownerAccountId,
      answers: { item_rope: { primaryScale: scale } },
    };
    await TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).setEncrypted(key, payload);
  };
  const storedScale = async (key: string): Promise<ChecklistScaleLevelType | undefined> => {
    const stored = await TestBed.inject(
      BROWSER_STORAGE_REPOSITORY_TOKEN,
    ).getEncrypted<ChecklistEncryptedAutosavePayload>(key);
    const answers: Readonly<Record<string, ItemResponseValue>> = stored?.answers ?? {};
    return answers['item_rope']?.primaryScale;
  };

  const remote = (answersJson: string): Record<string, unknown> => ({
    isSuccess: true,
    statusCode: 200,
    data: {
      id: 4,
      schemaVersion: '3.1',
      language: 'pt-BR',
      answersJson,
      clientUpdatedAtUtc: NEW,
      version: 2,
      createdAt: NEW,
      updatedAt: NEW,
    },
  });

  /** A cifra real roda fora do laço de eventos: espera o pedido aparecer em vez de contar ciclos. */
  const nextRequest = async (): Promise<TestRequest> => {
    for (let attempt = 0; attempt < 500; attempt += 1) {
      const [request] = http.match(CURRENT_URL);
      if (request) {
        return request;
      }
      await settle();
    }
    throw new Error('Expected a request that never came.');
  };

  /** Entra na reconciliação da conta vazia e devolve o PUT do rascunho, ainda sem resposta. */
  const reconcileWithEmptyAccount = async () => {
    const syncing = service.syncOnSessionStarted();
    (await nextRequest()).flush({}, { status: 404, statusText: 'Not Found' });
    return { syncing, put: await nextRequest() };
  };

  /** Segura a próxima cifra até `release`. */
  const holdNextEncryption = (): (() => void) => {
    const crypto = TestBed.inject(CryptoService);
    const encrypt = crypto.encrypt.bind(crypto);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    jest.spyOn(crypto, 'encrypt').mockImplementationOnce(async (text: string) => {
      await gate;
      return encrypt(text);
    });
    return release;
  };

  /**
   * A produção detecta a alteração comparando `lastUpdatedAt`, em milissegundos: duas no mesmo milissegundo contam como
   * uma. Falseia só o `Date` (timers e cifra seguem reais) e devolve o avanço para o instante seguinte.
   */
  const controlClock = (): (() => void) => {
    jest.useFakeTimers({
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
      now: Date.now(),
    });
    return () => jest.setSystemTime(Date.now() + 1);
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    storedKey = null;
    boot();
  });

  afterEach(() => {
    service.stop();
    jest.useRealTimers();
    jest.restoreAllMocks();
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('guest draft on sign-in', () => {
    // Cenário: visitante grava o rascunho e entra; o envio para a conta vazia é aceito.
    // Objetivo: a origem some, as respostas ficam em memória e nada sobra no navegador.
    it('should move the guest draft to the account and drop it after the upload', async () => {
      // Arrange
      answer(ChecklistScaleLevelType.Curious);
      await local.save();
      login(19);

      // Act
      const { syncing, put } = await reconcileWithEmptyAccount();
      const guestDuringUpload = localStorage.getItem(draftKey(null));
      const accountDuringUpload = await storedScale(draftKey(19));
      put.flush(remote(put.request.body.answersJson));
      await syncing;

      // Assert
      expect(guestDuringUpload).toBeNull();
      expect(accountDuringUpload).toBe(ChecklistScaleLevelType.Curious);
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Curious);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
    });

    // Cenário: página recarregada com rascunho de visitante e envio que falha.
    // Objetivo: o rascunho fica na chave da conta, nunca em cópia na do visitante.
    it('should keep the draft under the account key when the upload fails', async () => {
      // Arrange
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);
      login(19);

      // Act
      const { syncing, put } = await reconcileWithEmptyAccount();
      put.flush({}, { status: 500, statusText: 'Server Error' });
      await syncing;

      // Assert
      expect(localStorage.getItem(draftKey(null))).toBeNull();
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.Curious);
    });

    // Cenário: o rascunho da conta é mais recente que o do visitante.
    // Objetivo: vai o da conta; o do visitante continua guardado, inclusive depois do envio aceito.
    it('should keep the guest draft when the account draft is newer', async () => {
      // Arrange
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);
      await putDraft(draftKey(19), ChecklistScaleLevelType.HardLimit, NEW, 19);
      login(19);

      // Act
      const { syncing, put } = await reconcileWithEmptyAccount();
      put.flush(remote(put.request.body.answersJson));
      await syncing;

      // Assert
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.HardLimit);
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
    });

    // Cenário: o rascunho do visitante é mais recente que o da conta.
    // Objetivo: ele é movido e substitui o da conta.
    it('should replace the account draft when the guest draft is newer', async () => {
      // Arrange
      await putDraft(draftKey(19), ChecklistScaleLevelType.HardLimit, OLD, 19);
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, NEW);
      login(19);

      // Act
      const { syncing, put } = await reconcileWithEmptyAccount();
      put.flush({}, { status: 500, statusText: 'Server Error' });
      await syncing;

      // Assert
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Curious);
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.Curious);
      expect(localStorage.getItem(draftKey(null))).toBeNull();
    });

    // Cenário: visitante com respostas em memória entra numa conta que tem rascunho mais recente.
    // Objetivo: as do visitante ficam guardadas como dele, a memória passa a ter as da conta e nada dele é enviado.
    it('should swap the memory for a newer account draft and keep the guest answers', async () => {
      // Arrange
      await putDraft(draftKey(19), ChecklistScaleLevelType.HardLimit, '2999-01-01T00:00:00.000Z');
      answer(ChecklistScaleLevelType.Curious);
      login(19);

      // Act
      const { syncing, put } = await reconcileWithEmptyAccount();
      const uploaded = put.request.body.answersJson as string;
      put.flush(remote(uploaded));
      await syncing;

      // Assert
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.HardLimit);
      expect(uploaded).toContain(`"primaryScale":${ChecklistScaleLevelType.HardLimit}`);
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
    });

    // Cenário: a sessão da própria conta expira com a página aberta e há um rascunho de visitante guardado.
    // Objetivo: ao voltar, as respostas da conta em memória não consomem o rascunho do visitante.
    it('should leave the guest draft alone when the memory already belongs to the account', async () => {
      // Arrange
      login(19);
      answer(ChecklistScaleLevelType.Favorite);
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, '2999-01-01T00:00:00.000Z');
      expire();
      login(19);

      // Act
      const { syncing, put } = await reconcileWithEmptyAccount();
      put.flush(remote(put.request.body.answersJson));
      await syncing;

      // Assert
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Favorite);
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
    });

    // Cenário: a sessão chega enquanto o rascunho do visitante ainda está sendo decifrado.
    // Objetivo: a leitura de visitante é descartada e quem reconcilia é a consulta à conta.
    it('should drop a guest restore that ends after the sign-in', async () => {
      // Arrange
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);

      // Act
      const restoring = local.restore();
      login(19);
      const restored = await restoring;

      // Assert
      expect(restored.restored).toBe(false);
      expect(state.answers()).toEqual({});
      expect(localStorage.getItem(draftKey(null))).not.toBeNull();
    });
  });

  describe('logout', () => {
    const seedOthers = async (): Promise<void> => {
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);
      await putDraft(draftKey(42), ChecklistScaleLevelType.HardLimit, OLD, 42);
    };
    const expectOnlyAccountRemoved = async (): Promise<void> => {
      expect(localStorage.getItem(draftKey(19))).toBeNull();
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
      expect(await storedScale(draftKey(42))).toBe(ChecklistScaleLevelType.HardLimit);
      expect(state.answers()).toEqual({});
      expect(localStorage.getItem(stateKey(19))).toContain('classic');
      expect(state.viewMode()).toBe('full');
    };
    const prepare = async (): Promise<void> => {
      await seedOthers();
      localStorage.setItem(
        stateKey(null),
        JSON.stringify({ schemaVersion: '3.1', viewMode: 'full' }),
      );
      login(19);
      answer(ChecklistScaleLevelType.Favorite);
      state.setViewMode('classic');
      await local.save();
    };

    // Cenário: saída com token; a tela limpa os caches antes de a sessão local terminar.
    // Objetivo: só o rascunho da conta sai e a tela mostra o estado do visitante.
    it('should remove only the account draft on a logout with token', async () => {
      // Arrange
      await prepare();

      // Act
      auth.logout().subscribe(() => service.handleLogoutCleanup());
      http.expectOne(`${API}/auth/logout`).flush({ isSuccess: true, statusCode: 200, data: true });

      // Assert
      await expectOnlyAccountRemoved();
    });

    // Cenário: a sessão termina antes da limpeza (sem token).
    // Objetivo: o mesmo resultado.
    it('should remove only the account draft when the session ended before the cleanup', async () => {
      // Arrange
      await prepare();

      // Act
      expire();
      service.handleLogoutCleanup();

      // Assert
      await expectOnlyAccountRemoved();
    });

    // Cenário: o rascunho ainda está sendo cifrado quando ele é apagado.
    // Objetivo: a gravação atrasada não recria a chave.
    it.each([
      ['logout', (): void => service.handleLogoutCleanup()],
      ['clear', (): void => local.clear()],
      ['purge', (): void => TestBed.inject(ScopedStorageMaintenanceService).purgeUserScope(19)],
    ])('should not recreate the draft of a save in flight during %s', async (_label, erase) => {
      // Arrange
      login(19);
      answer(ChecklistScaleLevelType.Favorite);
      const release = holdNextEncryption();
      const saving = local.save();

      // Act
      erase();
      release();
      const result = await saving;

      // Assert
      expect(result.saved).toBe(false);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
    });

    // Cenário: uma cifra antiga termina depois de uma gravação mais nova.
    // Objetivo: o conteúdo mais novo permanece.
    it('should not overwrite a newer save with an older one', async () => {
      // Arrange
      answer(ChecklistScaleLevelType.Curious);
      const release = holdNextEncryption();
      const older = local.save();
      answer(ChecklistScaleLevelType.HardLimit);
      await local.save();

      // Act
      release();
      await older;

      // Assert
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.HardLimit);
    });
  });

  describe('expired session and account switch', () => {
    // Cenário: a sessão expira com a página aberta, a pessoa continua e depois recarrega.
    // Objetivo: grava na chave da conta, o visitante não vê nada e a conta recupera ao voltar.
    it('should keep writing to the account and hide it from the visitor after a reload', async () => {
      // Arrange
      login(19);
      answer(ChecklistScaleLevelType.Favorite);
      expire();
      await service.saveNow();
      const guestAfterSave = localStorage.getItem(draftKey(null));
      sessionStorage.clear();

      // Act
      boot();
      const restoredAsGuest = await service.restoreFromAutosave();
      const visible = state.answers();
      login(19);
      const { syncing, put } = await reconcileWithEmptyAccount();
      put.flush({}, { status: 500, statusText: 'Server Error' });
      await syncing;

      // Assert
      expect(guestAfterSave).toBeNull();
      expect(restoredAsGuest).toBe(false);
      expect(visible).toEqual({});
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Favorite);
    });

    // Cenário: a conta 42 assume a aba da 19.
    // Objetivo: só a memória é limpa; o rascunho da 19 não é apagado nem mostrado.
    it('should not delete nor show the previous account draft', async () => {
      // Arrange
      login(19);
      answer(ChecklistScaleLevelType.Favorite);
      await local.save();
      expire();

      // Act
      login(42);

      // Assert
      expect(state.answers()).toEqual({});
      expect(await local.readEncryptedDraft()).toBeNull();
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.Favorite);
    });

    // Cenário: "Apagar preenchimento" com a sessão expirada e a página aberta.
    // Objetivo: saem o rascunho e a navegação da conta; os do visitante ficam e a memória continua da conta.
    it('should erase the account data when clearing after the session expired', async () => {
      // Arrange
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);
      localStorage.setItem(stateKey(null), JSON.stringify({ schemaVersion: '3.1' }));
      login(19);
      answer(ChecklistScaleLevelType.Favorite);
      state.setViewMode('classic');
      await local.save();
      expire();

      // Act
      const cleared = await service.clearAutosave();

      // Assert
      expect(cleared).toBe(true);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
      expect(localStorage.getItem(stateKey(19))).toBeNull();
      expect(localStorage.getItem(draftKey(null))).not.toBeNull();
      expect(localStorage.getItem(stateKey(null))).not.toBeNull();
      expect(state.ownerAccountId).toBe(19);
    });

    // Cenário: "Apagar preenchimento" com a sessão expirada e um novo preenchimento em seguida.
    // Objetivo: o rascunho do visitante guardado não é sobrescrito.
    it('should not overwrite the guest draft with a fill made after clearing', async () => {
      // Arrange
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);
      login(19);
      answer(ChecklistScaleLevelType.Favorite);
      expire();
      await service.clearAutosave();
      answer(ChecklistScaleLevelType.HardLimit);

      // Act
      await service.saveNow();

      // Assert
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.HardLimit);
    });

    // Cenário: "Apagar preenchimento" com a sessão expirada e sem rascunho de visitante.
    // Objetivo: o preenchimento seguinte volta a ser do visitante.
    it('should release the owner when there is no guest draft', async () => {
      // Arrange
      login(19);
      answer(ChecklistScaleLevelType.Favorite);
      expire();

      // Act
      await service.clearAutosave();

      // Assert
      expect(state.ownerAccountId).toBeNull();
    });

    // Cenário: termos pendentes (entrada sem sincronização) e sessão expirada, com rascunho mais novo na conta.
    // Objetivo: as respostas do visitante não sobrescrevem o rascunho da conta.
    it('should not write unreconciled guest answers over a newer account draft', async () => {
      // Arrange
      await putDraft(
        draftKey(19),
        ChecklistScaleLevelType.HardLimit,
        '2999-01-01T00:00:00.000Z',
        19,
      );
      answer(ChecklistScaleLevelType.Curious);
      login(19);
      expire();

      // Act
      await service.saveNow();

      // Assert
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.HardLimit);
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
      expect(state.ownerAccountId).toBeNull();
    });
  });

  describe('guest draft set aside by the account draft', () => {
    const markerKey = (userId: number): string =>
      resolveScopedStorageKey(CHECKLIST_DECLINED_GUEST_DRAFT_KEY, userId);

    /** Entra com o rascunho da conta vencendo o do visitante e devolve o que foi enviado. */
    const signInWithNewerAccountDraft = async (): Promise<string> => {
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);
      await putDraft(draftKey(19), ChecklistScaleLevelType.HardLimit, NEW, 19);
      login(19);
      const { syncing, put } = await reconcileWithEmptyAccount();
      const uploaded = put.request.body.answersJson as string;
      put.flush(remote(uploaded));
      await syncing;
      service.stop();
      return uploaded;
    };
    const syncWith = async (answersJson: string): Promise<void> => {
      const syncing = service.syncOnSessionStarted();
      (await nextRequest()).flush(remote(answersJson));
      await syncing;
    };

    // Cenário: o rascunho da conta vence, é enviado e a página é recarregada.
    // Objetivo: o do visitante continua guardado; o marcador tem só a data.
    it('should not claim the set aside guest draft after a reload', async () => {
      // Arrange
      const uploaded = await signInWithNewerAccountDraft();
      boot();
      const confirm = jest.spyOn(TestBed.inject(UiFeedbackHostService), 'confirm');
      login(19);

      // Act
      await syncWith(uploaded);

      // Assert
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.HardLimit);
      expect(confirm).not.toHaveBeenCalled();
      expect(JSON.parse(localStorage.getItem(markerKey(19)) ?? 'null')).toBe(OLD);
    });

    // Cenário: a conta sai e entra de novo.
    // Objetivo: o marcador sobrevive ao logout.
    it('should keep the marker through a logout', async () => {
      // Arrange
      const uploaded = await signInWithNewerAccountDraft();
      service.handleLogoutCleanup();
      expire();
      login(19);

      // Act
      await syncWith(uploaded);

      // Assert
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
    });

    // Cenário: o visitante altera o rascunho preterido.
    // Objetivo: com data nova, ele volta a ser candidato.
    it('should claim the guest draft again once the visitor changes it', async () => {
      // Arrange
      await signInWithNewerAccountDraft();
      await putDraft(draftKey(null), ChecklistScaleLevelType.Favorite, NEW);
      boot();
      login(19);

      // Act
      const { syncing, put } = await reconcileWithEmptyAccount();
      put.flush({}, { status: 500, statusText: 'Server Error' });
      await syncing;

      // Assert
      expect(localStorage.getItem(draftKey(null))).toBeNull();
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.Favorite);
    });

    // Cenário: a sessão chega tarde, com o rascunho preterido já restaurado em memória e sem alteração.
    // Objetivo: a memória passa a ter os dados da conta e nada do visitante é enviado.
    it('should not send an untouched set aside draft restored before a late session', async () => {
      // Arrange
      const uploaded = await signInWithNewerAccountDraft();
      boot();
      await service.restoreFromAutosave();
      const restored = scaleInMemory();
      login(19);

      // Act
      await syncWith(uploaded);

      // Assert
      expect(restored).toBe(ChecklistScaleLevelType.Curious);
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.HardLimit);
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
      expect(http.match(CURRENT_URL)).toHaveLength(0);
    });
  });

  describe('claim of the guest answers in memory', () => {
    const FUTURE = '2999-01-01T00:00:00.000Z';
    const { Curious, Favorite, HardLimit } = ChecklistScaleLevelType;

    const claim = (isCurrent: () => boolean = () => true) =>
      local.takePendingDraft(isCurrent, local.snapshotAnswers());
    const repository = () => TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);

    /** Executa `action` durante o preparo do rascunho da conta. */
    const duringPreparation = (action: () => void): void => {
      const catalog = TestBed.inject(ChecklistCatalogService);
      const ensure = catalog.ensureEditionActive.bind(catalog);
      jest.spyOn(catalog, 'ensureEditionActive').mockImplementationOnce((edition) => {
        action();
        return ensure(edition);
      });
    };

    /** Executa `action` durante a próxima cifra. */
    const duringEncryption = (action: () => void): void => {
      const crypto = TestBed.inject(CryptoService);
      const encrypt = crypto.encrypt.bind(crypto);
      jest.spyOn(crypto, 'encrypt').mockImplementationOnce((text: string) => {
        action();
        return encrypt(text);
      });
    };

    const refuseWrites = (): void => {
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });
    };

    /** Visitante responde e entra numa conta com rascunho mais recente. */
    const signInOverNewerAccountDraft = async (): Promise<() => void> => {
      const nextInstant = controlClock();
      await putDraft(draftKey(19), HardLimit, FUTURE, 19);
      answer(Curious);
      login(19);
      return () => {
        nextInstant();
        answer(Favorite);
      };
    };

    /** Visitante com o rascunho preterido restaurado em memória entra na conta. */
    const signInWithSetAsideAnswers = async (): Promise<void> => {
      answer(Curious);
      const savedAt = state.lastUpdatedAt() as string;
      await putDraft(draftKey(null), Curious, savedAt);
      repository().set(
        resolveScopedStorageKey(CHECKLIST_DECLINED_GUEST_DRAFT_KEY, 19),
        savedAt,
        undefined,
        'local',
      );
      login(19);
    };

    // Cenário: a resposta é alterada enquanto o rascunho mais novo da conta é preparado.
    // Objetivo: a alteração fica em memória e nada é guardado no visitante.
    it('should keep an edit made while the account draft is prepared', async () => {
      // Arrange
      const edit = await signInOverNewerAccountDraft();
      duringPreparation(edit);

      // Act
      const result = await claim();

      // Assert
      expect(result?.answers['item_rope']?.primaryScale).toBe(Favorite);
      expect(scaleInMemory()).toBe(Favorite);
      expect(local.hasGuestAnswers).toBe(false);
      expect(localStorage.getItem(draftKey(null))).toBeNull();
    });

    // Cenário: a conta muda enquanto o rascunho dela é preparado.
    // Objetivo: nada é gravado nem trocado.
    it('should give up when the account changes while its draft is prepared', async () => {
      // Arrange
      await signInOverNewerAccountDraft();
      const isCurrent = jest.fn().mockReturnValueOnce(true).mockReturnValue(false);

      // Act
      const result = await claim(isCurrent);

      // Assert
      expect(result).toBeNull();
      expect(isCurrent).toHaveBeenCalledTimes(2);
      expect(scaleInMemory()).toBe(Curious);
      expect(local.hasGuestAnswers).toBe(true);
      expect(localStorage.getItem(draftKey(null))).toBeNull();
    });

    // Cenário: a conta muda enquanto as respostas do visitante são gravadas, com ou sem falha na gravação.
    // Objetivo: a memória não é trocada, nada é marcado como preterido e não há erro.
    it.each([['stored'], ['refused']])(
      'should give up when the account changes and the guest copy is %s',
      async (outcome) => {
        // Arrange
        await signInOverNewerAccountDraft();
        const isCurrent = jest
          .fn()
          .mockReturnValueOnce(true)
          .mockReturnValueOnce(true)
          .mockReturnValue(false);
        if (outcome === 'refused') {
          duringEncryption(refuseWrites);
        }

        // Act
        const result = await claim(isCurrent);

        // Assert
        expect(result).toBeNull();
        expect(isCurrent).toHaveBeenCalledTimes(3);
        expect(scaleInMemory()).toBe(Curious);
        expect(local.hasGuestAnswers).toBe(true);
        expect(
          localStorage.getItem(resolveScopedStorageKey(CHECKLIST_DECLINED_GUEST_DRAFT_KEY, 19)),
        ).toBeNull();
      },
    );

    // Cenário: o navegador recusa a gravação das respostas do visitante.
    // Objetivo: a consulta falha antes de trocar a memória.
    it('should fail without swapping the memory when the guest answers cannot be stored', async () => {
      // Arrange
      await signInOverNewerAccountDraft();
      refuseWrites();

      // Act
      const claiming = claim();

      // Assert
      await expect(claiming).rejects.toThrow('Guest answers could not be stored.');
      expect(scaleInMemory()).toBe(Curious);
      expect(local.hasGuestAnswers).toBe(true);
    });

    // Cenário: a resposta é alterada durante a cifra das respostas do visitante.
    // Objetivo: o visitante fica com a cópia anterior e a memória não é trocada.
    it('should keep an edit made while the guest answers are stored', async () => {
      // Arrange
      const edit = await signInOverNewerAccountDraft();
      duringEncryption(edit);

      // Act
      const result = await claim();

      // Assert
      expect(result?.answers['item_rope']?.primaryScale).toBe(Favorite);
      expect(scaleInMemory()).toBe(Favorite);
      expect(local.hasGuestAnswers).toBe(false);
      expect(await storedScale(draftKey(null))).toBe(Curious);
    });

    // Cenário: o rascunho da conta não decifra e a chave criptográfica está indisponível.
    // Objetivo: ele não é sobrescrito e as respostas continuam pendentes.
    it('should not write over an account draft that cannot be read', async () => {
      // Arrange
      await putDraft(draftKey(19), HardLimit, OLD, 19);
      const before = localStorage.getItem(draftKey(19));
      answer(Curious);
      login(19);
      jest.spyOn(repository(), 'getEncrypted').mockResolvedValue(null);
      jest
        .spyOn(TestBed.inject(CryptoService), 'getOrInitializeSessionKey')
        .mockRejectedValue(new Error('unavailable'));

      // Act
      const result = await claim();

      // Assert
      expect(result?.answers['item_rope']?.primaryScale).toBe(Curious);
      expect(localStorage.getItem(draftKey(19))).toBe(before);
      expect(local.hasGuestAnswers).toBe(true);
    });

    // Cenário: a gravação na conta é recusada.
    // Objetivo: o rascunho do visitante fica e as respostas continuam pendentes.
    it('should keep the guest draft when the account draft cannot be written', async () => {
      // Arrange
      await putDraft(draftKey(null), Curious, OLD);
      answer(Favorite);
      login(19);
      refuseWrites();

      // Act
      const result = await claim();

      // Assert
      expect(result?.answers['item_rope']?.primaryScale).toBe(Favorite);
      expect(localStorage.getItem(draftKey(null))).not.toBeNull();
      expect(local.hasGuestAnswers).toBe(true);
    });

    // Cenário: o rascunho do visitante muda enquanto a conta é gravada.
    // Objetivo: a origem alterada não é removida.
    it('should keep a guest draft changed while the account draft is written', async () => {
      // Arrange
      await putDraft(draftKey(null), Curious, OLD);
      answer(Favorite);
      login(19);
      duringEncryption(() => localStorage.setItem(draftKey(null), 'changed'));

      // Act
      await claim();

      // Assert
      expect(localStorage.getItem(draftKey(null))).toBe('changed');
      expect(await storedScale(draftKey(19))).toBe(Favorite);
      expect(local.hasGuestAnswers).toBe(false);
    });

    // Cenário: o rascunho preterido está em memória e a conta não tem rascunho.
    // Objetivo: a memória é esvaziada e o do visitante continua guardado.
    it('should drop the set aside answers when the account has no draft', async () => {
      // Arrange
      await signInWithSetAsideAnswers();

      // Act
      const result = await claim();

      // Assert
      expect(result).toBeNull();
      expect(state.answers()).toEqual({});
      expect(local.hasGuestAnswers).toBe(false);
      expect(await storedScale(draftKey(null))).toBe(Curious);
    });

    // Cenário: o rascunho preterido está em memória sem alteração e a conta tem o dela.
    // Objetivo: a memória passa a ter só o da conta.
    it('should replace the set aside answers with the account draft', async () => {
      // Arrange
      await putDraft(draftKey(19), HardLimit, FUTURE, 19);
      await signInWithSetAsideAnswers();

      // Act
      const result = await claim();

      // Assert
      expect(result?.answers['item_rope']?.primaryScale).toBe(HardLimit);
      expect(scaleInMemory()).toBe(HardLimit);
      expect(local.hasGuestAnswers).toBe(false);
    });

    // Cenário: a conta muda enquanto o rascunho dela é preparado para substituir o preterido.
    // Objetivo: a memória não é alterada.
    it('should keep the set aside answers when the account changes', async () => {
      // Arrange
      await putDraft(draftKey(19), HardLimit, FUTURE, 19);
      await signInWithSetAsideAnswers();
      const isCurrent = jest.fn().mockReturnValueOnce(true).mockReturnValue(false);

      // Act
      const result = await claim(isCurrent);

      // Assert
      expect(result).toBeNull();
      expect(isCurrent).toHaveBeenCalledTimes(2);
      expect(scaleInMemory()).toBe(Curious);
      expect(local.hasGuestAnswers).toBe(true);
    });
  });

  describe('navigation without owner', () => {
    // Cenário: boot com a dica de uma conta e restauração do rascunho do visitante.
    // Objetivo: a navegação é gravada na chave do visitante e a da conta não muda.
    it('should write the guest navigation when the answers have no owner', async () => {
      // Arrange
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
      localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '19');
      const record = JSON.stringify({ schemaVersion: '3.1', viewMode: 'classic' });
      localStorage.setItem(stateKey(19), record);
      boot();

      // Act
      await service.restoreFromAutosave();

      // Assert
      expect(localStorage.getItem(stateKey(19))).toBe(record);
      expect(localStorage.getItem(stateKey(null))).not.toBeNull();
    });
  });

  describe('account lookup and account draft', () => {
    // Cenário: o visitante entra, a consulta à conta falha e ele sai.
    // Objetivo: o rascunho do visitante não é movido nem perdido.
    it('should keep the guest draft when the lookup fails before a logout', async () => {
      // Arrange
      answer(ChecklistScaleLevelType.Curious);
      await local.save();
      login(19);
      const syncing = service.syncOnSessionStarted();
      (await nextRequest()).flush({}, { status: 500, statusText: 'Server Error' });
      await syncing;

      // Act
      auth.logout().subscribe(() => service.handleLogoutCleanup());
      http.expectOne(`${API}/auth/logout`).flush({ isSuccess: true, statusCode: 200, data: true });

      // Assert
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
    });

    // Cenário: a decifra do rascunho da conta falha uma vez na entrada.
    // Objetivo: ele é relido e entra na reconciliação, em vez de ser apagado sem ter sido lido.
    it('should reread the account draft after a momentary decryption failure', async () => {
      // Arrange
      await putDraft(draftKey(19), ChecklistScaleLevelType.HardLimit, NEW, 19);
      login(19);
      const repository = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
      jest.spyOn(repository, 'getEncrypted').mockResolvedValueOnce(null);

      // Act
      const { syncing, put } = await reconcileWithEmptyAccount();
      put.flush({}, { status: 500, statusText: 'Server Error' });
      await syncing;

      // Assert
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.HardLimit);
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.HardLimit);
    });

    // Cenário: a chave criptográfica fica indisponível durante a entrada, com rascunho na conta e no visitante.
    // Objetivo: nada é apagado nem sobrescrito.
    it('should keep the account draft that could not be read', async () => {
      // Arrange
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, NEW);
      await putDraft(draftKey(19), ChecklistScaleLevelType.HardLimit, OLD, 19);
      const before = [localStorage.getItem(draftKey(null)), localStorage.getItem(draftKey(19))];
      login(19);
      const repository = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
      jest.spyOn(repository, 'getEncrypted').mockResolvedValue(null);
      jest
        .spyOn(TestBed.inject(CryptoService), 'getOrInitializeSessionKey')
        .mockRejectedValue(new Error('unavailable'));

      // Act
      const syncing = service.syncOnSessionStarted();
      (await nextRequest()).flush(remote('{"formatVersion":3,"answers":{}}'));
      await syncing;

      // Assert
      expect([localStorage.getItem(draftKey(null)), localStorage.getItem(draftKey(19))]).toEqual(
        before,
      );
    });
  });

  describe('draft from before the scope', () => {
    const LEGACY = CHECKLIST_ENCRYPTED_AUTOSAVE_KEY;

    // Cenário: rascunho sem sufixo, sem dono ou com dono, migrado duas vezes.
    // Objetivo: vai para a chave do dono, mesmo sendo de outra conta, e a segunda execução não muda nada.
    it.each([
      ['no owner', undefined, null],
      ['the current account', 19, 19],
      ['another account', 42, 42],
    ])('should move a legacy draft with %s', async (_label, owner, target) => {
      // Arrange
      await putDraft(LEGACY, ChecklistScaleLevelType.Favorite, OLD, owner);
      const envelope = localStorage.getItem(LEGACY);
      state.ownerAccountId = 19;

      // Act
      await local.migrateLegacyDraftIfNeeded();
      await local.migrateLegacyDraftIfNeeded();
      const visible = await local.readEncryptedDraft();

      // Assert
      expect(localStorage.getItem(LEGACY)).toBeNull();
      expect(localStorage.getItem(draftKey(target))).toBe(envelope);
      expect(visible === null).toBe(target !== 19);
    });

    // Cenário: já existe rascunho no destino.
    // Objetivo: vale o mais recente.
    it.each([
      [OLD, ChecklistScaleLevelType.HardLimit],
      [NEW, ChecklistScaleLevelType.Curious],
    ])('should keep the newest between legacy (%s) and target', async (savedAt, expected) => {
      // Arrange
      await putDraft(LEGACY, ChecklistScaleLevelType.Curious, savedAt);
      await putDraft(
        draftKey(null),
        ChecklistScaleLevelType.HardLimit,
        savedAt === OLD ? NEW : OLD,
      );

      // Act
      await local.migrateLegacyDraftIfNeeded();

      // Assert
      expect(await storedScale(draftKey(null))).toBe(expected);
      expect(localStorage.getItem(LEGACY)).toBeNull();
    });

    // Cenário: rascunho sem sufixo que a chave atual não decifra.
    // Objetivo: fica intacto, nada é mostrado, e só "Apagar preenchimento" o remove.
    it('should keep an unreadable legacy draft until it is explicitly cleared', async () => {
      // Arrange
      const unreadable = JSON.stringify({
        __kcmEncryptedEnvelope: true,
        v: 1,
        alg: 'AES-GCM',
        payload: btoa('not-a-valid-ciphertext-at-all'),
      });
      localStorage.setItem(LEGACY, unreadable);

      // Act
      const restored = await local.restore();
      const kept = localStorage.getItem(LEGACY);
      await service.clearAutosave();

      // Assert
      expect(restored.restored).toBe(false);
      expect(kept).toBe(unreadable);
      expect(localStorage.getItem(LEGACY)).toBeNull();
    });

    // Cenário: o navegador recusa a gravação no destino.
    // Objetivo: o rascunho original continua e nada é mostrado.
    it('should keep the legacy draft when the target cannot be written', async () => {
      // Arrange
      await putDraft(LEGACY, ChecklistScaleLevelType.Favorite, OLD);
      const envelope = localStorage.getItem(LEGACY);
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      // Act
      const restored = await local.restore();

      // Assert
      expect(restored.restored).toBe(false);
      expect(localStorage.getItem(LEGACY)).toBe(envelope);
    });

    // Cenário: rascunho preso à chave antiga de `sessionStorage` e sem espaço para recifrar.
    // Objetivo: a chave antiga não é descartada enquanto o rascunho depende dela.
    it('should keep the old session key while the legacy draft still needs it', async () => {
      // Arrange
      const oldKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
        'encrypt',
        'decrypt',
      ]);
      const exported = await TestBed.inject(CryptoService).exportKey(oldKey);
      sessionStorage.setItem(SESSION_CRYPTO_KEY_STORAGE, JSON.stringify(exported));
      localStorage.setItem(
        LEGACY,
        JSON.stringify({
          __kcmEncryptedEnvelope: true,
          v: 1,
          alg: 'AES-GCM',
          payload: await TestBed.inject(CryptoService).encrypt('{"answers":{}}', oldKey),
        }),
      );
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      // Act
      await local.migrateLegacyDraftIfNeeded();

      // Assert
      expect(sessionStorage.getItem(SESSION_CRYPTO_KEY_STORAGE)).not.toBeNull();
      expect(localStorage.getItem(LEGACY)).not.toBeNull();
    });
  });

  describe('navigation and edition', () => {
    const record = (viewMode: string, versionType: ChecklistVersionType): string =>
      JSON.stringify({ schemaVersion: '3.1', viewMode, versionType });

    // Cenário: visitante e conta com navegação e edição próprias, sem respostas nem modo confirmado.
    // Objetivo: cada troca de escopo relê o registro certo, sem gravar nem enviar.
    it('should reread the navigation of each scope without writing', () => {
      // Arrange
      localStorage.setItem(stateKey(null), record('full', ChecklistVersionType.Minimal));
      localStorage.setItem(stateKey(19), record('classic', ChecklistVersionType.Complete));
      boot();
      const guest = [state.viewMode(), state.versionType()];
      const setItem = jest.spyOn(Storage.prototype, 'setItem');

      // Act
      login(19);
      const account = [state.viewMode(), state.versionType()];
      expire();
      service.handleLogoutCleanup();

      // Assert
      expect(guest).toEqual(['full', ChecklistVersionType.Minimal]);
      expect(account).toEqual(['classic', ChecklistVersionType.Complete]);
      expect([state.viewMode(), state.versionType()]).toEqual([
        'full',
        ChecklistVersionType.Minimal,
      ]);
      expect(setItem.mock.calls.filter(([key]) => key.startsWith(CHECKLIST_STORAGE_KEY))).toEqual(
        [],
      );
      expect(service.hasUnsavedChanges()).toBe(false);
      http.expectNone(CURRENT_URL);
    });

    // Cenário: a sessão expira com a página aberta e a navegação muda.
    // Objetivo: a gravação vai para a conta e não sobrescreve a do visitante.
    it('should keep writing the account navigation after the session expired', () => {
      // Arrange
      const guest = record('full', ChecklistVersionType.Minimal);
      localStorage.setItem(stateKey(null), guest);
      login(19);
      expire();

      // Act
      state.setViewMode('classic');

      // Assert
      expect(localStorage.getItem(stateKey(19))).toContain('classic');
      expect(localStorage.getItem(stateKey(null))).toBe(guest);
    });

    // Cenário: registro sem sufixo com respostas em texto puro e conta indicada no boot.
    // Objetivo: ele vai para o visitante já sem as respostas.
    it('should move the legacy record to the guest without the plaintext answers', () => {
      // Arrange
      localStorage.setItem('kcm_session_hint_v1', 'true');
      localStorage.setItem('kcm_storage_scope_hint_v1', '19');
      localStorage.setItem(
        CHECKLIST_STORAGE_KEY,
        JSON.stringify({ schemaVersion: '3.1', viewMode: 'full', answers: { item_rope: {} } }),
      );

      // Act
      boot();

      // Assert
      expect(localStorage.getItem(CHECKLIST_STORAGE_KEY)).toBeNull();
      expect(localStorage.getItem(stateKey(null))).not.toContain('answers');
      expect(localStorage.getItem(stateKey(null))).toContain('full');
    });
  });

  describe('autosave flags', () => {
    // Cenário: flags sem sufixo, preferências diferentes por conta.
    // Objetivo: a legada vira a do visitante e cada escopo lê a sua sem gravar.
    it('should keep one flag per scope', () => {
      // Arrange
      localStorage.setItem(CHECKLIST_AUTOSAVE_ENABLED_KEY, 'false');
      localStorage.setItem(`${CHECKLIST_AUTOSAVE_ENABLED_KEY}_user_19`, 'true');
      localStorage.setItem(`${CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY}_user_19`, 'false');
      boot();
      const cloud = TestBed.inject(ChecklistCloudAutosaveService);
      const guest = [local.isEnabled(), cloud.isEnabled()];

      // Act
      login(19);
      const account = [local.isEnabled(), cloud.isEnabled()];
      expire();

      // Assert
      expect(guest).toEqual([false, true]);
      expect(account).toEqual([true, false]);
      expect([local.isEnabled(), cloud.isEnabled()]).toEqual(guest);
      expect(localStorage.getItem(CHECKLIST_AUTOSAVE_ENABLED_KEY)).toBeNull();
      expect(localStorage.getItem(`${CHECKLIST_AUTOSAVE_ENABLED_KEY}_anonymous`)).toBe('false');
    });
  });

  describe('logout answered after another session started', () => {
    const profileKey = resolveScopedStorageKey(USER_PROFILE_ENCRYPTED_CACHE_KEY, 19);

    const flushLogout = (pending: TestRequest): void =>
      pending.flush({ isSuccess: true, statusCode: 200, data: true });

    /** Entra como 19 com rascunho e perfil guardados e pede a saída, ainda sem resposta. */
    const startLogout = async (): Promise<{ pending: TestRequest; cleanup: jest.Mock }> => {
      await putDraft(draftKey(19), ChecklistScaleLevelType.HardLimit, NEW, 19);
      localStorage.setItem(profileKey, 'profile');
      login(19);
      const cleanup = jest.fn(() => service.handleLogoutCleanup());
      auth.logout().subscribe(cleanup);
      return { pending: http.expectOne(`${API}/auth/logout`), cleanup };
    };

    // Cenário: a resposta da saída da 19 demora e a 42 entra antes dela.
    // Objetivo: sessão, memória e rascunho da 42 ficam; rascunho e perfil da 19 saem.
    it('should keep the new session and erase only the data of who left', async () => {
      // Arrange
      await putDraft(draftKey(42), ChecklistScaleLevelType.HardLimit, NEW, 42);
      const { pending, cleanup } = await startLogout();
      login(42);
      answer(ChecklistScaleLevelType.Favorite);

      // Act
      flushLogout(pending);

      // Assert
      expect(cleanup).not.toHaveBeenCalled();
      expect(auth.user()?.id).toBe(42);
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Favorite);
      expect(await storedScale(draftKey(42))).toBe(ChecklistScaleLevelType.HardLimit);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
      expect(localStorage.getItem(profileKey)).toBeNull();
    });

    // Cenário: a 42 entra e a sessão dela também termina antes de a resposta da 19 chegar.
    // Objetivo: a limpeza atrasada não apaga o rascunho da 42.
    it('should not erase the account that came and expired meanwhile', async () => {
      // Arrange
      await putDraft(draftKey(42), ChecklistScaleLevelType.HardLimit, NEW, 42);
      const { pending, cleanup } = await startLogout();
      login(42);
      expire();

      // Act
      flushLogout(pending);

      // Assert
      expect(cleanup).not.toHaveBeenCalled();
      expect(await storedScale(draftKey(42))).toBe(ChecklistScaleLevelType.HardLimit);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
    });

    // Cenário: a resposta demora, sem outro login.
    // Objetivo: a saída limpa normalmente.
    it('should clean up after a slow response without another login', async () => {
      // Arrange
      const { pending, cleanup } = await startLogout();
      await settle();

      // Act
      flushLogout(pending);

      // Assert
      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(auth.isAuthenticated()).toBe(false);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
    });

    // Cenário: um refresh é recusado enquanto a saída espera a resposta.
    // Objetivo: a época muda sem sessão nova e a limpeza ainda roda.
    it('should still clean up when a refresh is rejected during the logout', async () => {
      // Arrange
      const { pending, cleanup } = await startLogout();
      auth.refreshAccessToken().subscribe({ error: () => undefined });
      http.expectOne(`${API}/auth/refresh`).flush({}, { status: 401, statusText: 'Unauthorized' });

      // Act
      flushLogout(pending);

      // Assert
      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem(draftKey(19))).toBeNull();
    });
  });

  describe('sign-in during a save of the signed out visitor', () => {
    // Cenário: respostas de visitante não reconciliadas, sessão expirada e um login logo após o pedido de gravação.
    // Objetivo: nenhum rascunho de conta é sobrescrito e quem entrou continua dono das respostas.
    it.each([[19], [42]])('should not write over account drafts when %i signs in', async (next) => {
      // Arrange
      await putDraft(
        draftKey(19),
        ChecklistScaleLevelType.HardLimit,
        '2999-01-01T00:00:00.000Z',
        19,
      );
      await putDraft(draftKey(42), ChecklistScaleLevelType.HardLimit, NEW, 42);
      answer(ChecklistScaleLevelType.Curious);
      login(19);
      expire();

      // Act
      const saving = service.saveNow();
      login(next);
      await saving;

      // Assert
      expect(state.ownerAccountId).toBe(next);
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.HardLimit);
      expect(await storedScale(draftKey(42))).toBe(ChecklistScaleLevelType.HardLimit);
      expect(localStorage.getItem(draftKey(null))).toBeNull();
    });

    /** Responde como visitante, entra como 19, a consulta falha e a resposta é alterada já na conta. */
    const editAfterFailedLookup = async (): Promise<void> => {
      const nextInstant = controlClock();
      answer(ChecklistScaleLevelType.Curious);
      login(19);
      const failed = service.syncOnSessionStarted();
      (await nextRequest()).flush({}, { status: 500, statusText: 'Server Error' });
      await failed;
      nextInstant();
      answer(ChecklistScaleLevelType.Favorite);
    };

    // Cenário: edição logada após consulta que falhou, sessão expirada e página recarregada.
    // Objetivo: o visitante não vê nada e a conta recupera a edição ao entrar.
    it('should keep on the account an edit made after a failed lookup', async () => {
      // Arrange
      await editAfterFailedLookup();
      expire();

      // Act
      await service.saveNow();
      boot();
      await service.restoreFromAutosave();
      const seenByVisitor = scaleInMemory();
      login(19);
      const { syncing, put } = await reconcileWithEmptyAccount();
      put.flush(remote(put.request.body.answersJson as string));
      await syncing;

      // Assert
      expect(seenByVisitor).toBeUndefined();
      expect(localStorage.getItem(draftKey(null))).toBeNull();
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Favorite);
    });

    // Cenário: a mesma edição, com um rascunho mais novo que as respostas do visitante já guardado na conta.
    // Objetivo: nada vai ao visitante nem passa por cima da conta; a alteração segue em memória e pendente.
    it('should hold in memory an account edit that conflicts with a newer account draft', async () => {
      // Arrange
      await putDraft(
        draftKey(19),
        ChecklistScaleLevelType.HardLimit,
        '2999-01-01T00:00:00.000Z',
        19,
      );
      await editAfterFailedLookup();
      expire();

      // Act
      const saved = await service.saveNow();

      // Assert
      expect(saved).toBe(false);
      expect(service.hasUnsavedChanges()).toBe(true);
      expect(state.ownerAccountId).toBe(19);
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Favorite);
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.HardLimit);
      expect(localStorage.getItem(draftKey(null))).toBeNull();
    });

    // Cenário: depois de gravar na conta as respostas não reconciliadas, há outra gravação.
    // Objetivo: o rascunho recém-gravado não é tomado por um mais novo que devolva as respostas ao visitante.
    it('should not give the answers back to the visitor on a second save', async () => {
      // Arrange
      answer(ChecklistScaleLevelType.Curious);
      login(19);
      expire();
      await service.saveNow();
      await new Promise((resolve) => setTimeout(resolve, 5));

      // Act
      await service.saveNow();

      // Assert
      expect(state.ownerAccountId).toBe(19);
      expect(localStorage.getItem(draftKey(null))).toBeNull();
    });

    // Cenário: as respostas do visitante são apagadas antes de a conta ser consultada; a sessão expira depois.
    // Objetivo: o que veio da conta não vai para o visitante.
    it('should not give the account answers to the visitor after they were reconciled', async () => {
      // Arrange
      answer(ChecklistScaleLevelType.Curious);
      login(19);
      state.resetAnswersInMemory();
      const syncing = service.syncOnSessionStarted();
      (await nextRequest()).flush(
        remote(JSON.stringify({ item_rope: { primaryScale: ChecklistScaleLevelType.HardLimit } })),
      );
      await syncing;
      service.stop();
      expire();

      // Act
      await service.saveNow();

      // Assert
      expect(await storedScale(draftKey(null))).toBeUndefined();
      expect(await storedScale(draftKey(19))).toBe(ChecklistScaleLevelType.HardLimit);
    });
  });

  describe('import while the account is being looked up', () => {
    // Cenário: o rascunho preterido está em memória e um arquivo é importado durante a consulta à conta.
    // Objetivo: o importado continua em memória.
    it('should keep answers changed during the lookup over the set aside draft', async () => {
      // Arrange
      await putDraft(draftKey(null), ChecklistScaleLevelType.Curious, OLD);
      await putDraft(draftKey(19), ChecklistScaleLevelType.HardLimit, NEW, 19);
      login(19);
      const first = await reconcileWithEmptyAccount();
      const uploaded = first.put.request.body.answersJson as string;
      first.put.flush(remote(uploaded));
      await first.syncing;
      service.stop();
      boot();
      await service.restoreFromAutosave();
      login(19);
      const syncing = service.syncOnSessionStarted();
      const lookup = await nextRequest();
      state.importDraft({
        schemaVersion: '3.1',
        language: 'pt-BR',
        exportedAt: NEW,
        answers: { item_rope: { primaryScale: ChecklistScaleLevelType.Favorite } },
      });

      // Act
      const confirm = jest
        .spyOn(TestBed.inject(UiFeedbackHostService), 'confirm')
        .mockReturnValue(of(false));
      lookup.flush(remote(uploaded));
      const put = await nextRequest();
      put.flush(remote(put.request.body.answersJson as string));
      await syncing;

      // Assert
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Favorite);
      expect(await storedScale(draftKey(null))).toBe(ChecklistScaleLevelType.Curious);
      expect(confirm).toHaveBeenCalled();
    });

    // Cenário: a conta tem um rascunho mais novo que o do visitante e um arquivo é importado durante a consulta.
    // Objetivo: o importado não vai para o visitante nem é descartado; segue para a reconciliação.
    it('should reconcile answers imported over a newer account draft', async () => {
      // Arrange
      const nextInstant = controlClock();
      await putDraft(
        draftKey(19),
        ChecklistScaleLevelType.HardLimit,
        '2999-01-01T00:00:00.000Z',
        19,
      );
      answer(ChecklistScaleLevelType.Curious);
      login(19);
      const syncing = service.syncOnSessionStarted();
      const lookup = await nextRequest();
      nextInstant();
      state.importDraft({
        schemaVersion: '3.1',
        language: 'pt-BR',
        exportedAt: NEW,
        answers: { item_rope: { primaryScale: ChecklistScaleLevelType.Favorite } },
      });

      // Act
      lookup.flush({}, { status: 404, statusText: 'Not Found' });
      const put = await nextRequest();
      const uploaded = put.request.body.answersJson as string;
      put.flush(remote(uploaded));
      await syncing;

      // Assert
      expect(scaleInMemory()).toBe(ChecklistScaleLevelType.Favorite);
      expect(uploaded).toContain(`"primaryScale":${ChecklistScaleLevelType.Favorite}`);
      expect(localStorage.getItem(draftKey(null))).toBeNull();
    });
  });
});
