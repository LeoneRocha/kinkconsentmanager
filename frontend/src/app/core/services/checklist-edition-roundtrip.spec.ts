import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable, throwError } from 'rxjs';
import { provideTranslateService } from '@ngx-translate/core';
import { ChecklistDraft, ItemResponseValue } from '../models';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../models/enums';
import { markAccountConsulted } from '../testing/account-consulted';
import { API_BASE_URL } from './base-data.service';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import {
  ChecklistCatalogAdapter,
  ChecklistCatalogRequest,
} from '../repositories/catalog-adapters/catalog-adapter.contract';
import {
  buildCompleteEditionSchema,
  buildEditionCatalogAdapter,
  buildMinimalEditionSchema,
  EDITION_COMPLETE_ONLY_CHOICE_ID,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  EDITION_SHARED_ITEM_ID,
  fixtureUid,
} from '../testing/checklist-schema.fixtures';
import { CHECKLIST_FILLABLE_VERSIONS } from '../utils/checklist-version.helper';
import { parseAndValidateDraftContent } from '../workers/draft-import.processor';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistCloudAutosaveService } from './checklist-cloud-autosave.service';
import { ChecklistLocalAutosaveService } from './checklist-local-autosave.service';
import { ChecklistStateService } from './checklist-state.service';
import { CRYPTO_KEY_STORE_TOKEN, ICryptoKeyStore } from './crypto-key-store.service';
import { CryptoService } from './crypto.service';

const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';

/** Respostas da Completa, inclusive as perguntas que só existem nela (escala e escolha múltipla). */
const COMPLETE_ANSWERS: Record<string, ItemResponseValue> = {
  [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Enjoy },
  [EDITION_COMPLETE_ONLY_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Favorite },
  [EDITION_COMPLETE_ONLY_CHOICE_ID]: {
    selectedOptions: ['opt_a', 'opt_b'],
    selectedOptionUids: [fixtureUid('option', 'opt_a'), fixtureUid('option', 'opt_b')],
  },
};

describe('Edition round trip (restore, autosave and import by edition)', () => {
  let state: ChecklistStateService;
  let catalog: ChecklistCatalogService;
  let payload: ChecklistAnswersPayloadService;
  let cloud: ChecklistCloudAutosaveService;
  let local: ChecklistLocalAutosaveService;
  let crypto: CryptoService;
  let httpMock: HttpTestingController;
  let storedKey: CryptoKey | null;
  /** Quando `true`, o adapter de teste falha ao carregar a Completa (falha real de catálogo). */
  let failComplete: boolean;

  /** Adapter de teste: delega ao adapter padrão, mas falha para a Completa quando `failComplete` está ligado. */
  const adapter: ChecklistCatalogAdapter = {
    kind: 'static',
    load(request: ChecklistCatalogRequest): Observable<RawChecklistCatalog> {
      if (failComplete && request.versionType === ChecklistVersionType.Complete) {
        return throwError(() => new Error('catalog down'));
      }
      return buildEditionCatalogAdapter().load(request);
    },
  };

  /** Configura o módulo; `fillable` sobrescreve o token de edições preenchíveis (padrão do app: Mínima e Completa). */
  const setup = (fillable?: readonly ChecklistVersionType[]): void => {
    const keyStore: ICryptoKeyStore = {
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
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: CRYPTO_KEY_STORE_TOKEN, useValue: keyStore },
        { provide: CHECKLIST_CATALOG_ADAPTERS, useValue: adapter, multi: true },
        ...(fillable ? [{ provide: CHECKLIST_FILLABLE_VERSIONS, useValue: fillable }] : []),
      ],
    });
    state = TestBed.inject(ChecklistStateService);
    catalog = TestBed.inject(ChecklistCatalogService);
    payload = TestBed.inject(ChecklistAnswersPayloadService);
    cloud = TestBed.inject(ChecklistCloudAutosaveService);
    local = TestBed.inject(ChecklistLocalAutosaveService);
    crypto = TestBed.inject(CryptoService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
    markAccountConsulted();
  };

  /** Todas as respostas da Completa, inclusive as perguntas só dela, como o app as guarda (chaveadas pelo ID legado). */
  const expectAllCompleteAnswers = (): void => {
    expect(state.versionType()).toBe(ChecklistVersionType.Complete);
    expect(Object.keys(state.answers()).sort()).toEqual(Object.keys(COMPLETE_ANSWERS).sort());
    expect(state.answers()[EDITION_COMPLETE_ONLY_ITEM_ID].primaryScale).toBe(
      ChecklistScaleLevelType.Favorite,
    );
    expect(state.answers()[EDITION_COMPLETE_ONLY_CHOICE_ID].selectedOptions).toEqual([
      'opt_a',
      'opt_b',
    ]);
  };

  /** Monta o `answersJson` v3 de uma Completa como a nuvem o devolveria e volta à Mínima ativa. */
  const buildRemoteAnswersJson = async (): Promise<string> => {
    await catalog.ensureEditionActive(ChecklistVersionType.Complete);
    const json = payload.serialize(COMPLETE_ANSWERS);
    await catalog.ensureEditionActive(ChecklistVersionType.Minimal);
    return json;
  };

  /** Dispara o restore da nuvem e responde o GET com o registro Completo informado. */
  const restoreCloud = async (answersJson: string): Promise<{ restored: boolean }> => {
    const restorePromise = cloud.restore({ force: true });
    await Promise.resolve();
    httpMock.expectOne(CURRENT_URL).flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 9,
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        language: 'pt-BR',
        answersJson,
        clientUpdatedAtUtc: '2026-12-22T12:00:00.000Z',
        version: 4,
        createdAt: '2026-12-22T12:00:00.000Z',
        updatedAt: '2026-12-22T12:00:00.000Z',
      },
    });
    return restorePromise;
  };

  /** Grava um rascunho local cifrado da Completa e volta o app ao estado vazio com a Mínima ativa. */
  const storeLocalCompleteDraft = async (): Promise<void> => {
    local.initializeSessionKey();
    await crypto.getOrInitializeSessionKey();
    await catalog.ensureEditionActive(ChecklistVersionType.Complete);
    state.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Complete,
      answers: COMPLETE_ANSWERS,
    });
    await local.save();
    state.resetAllAnswers();
    await catalog.ensureEditionActive(ChecklistVersionType.Minimal);
    local.resetRestoreAttempt();
  };

  /** Recria o app (catálogo e serviços novos) mantendo o `localStorage` e a chave de sessão. */
  const restartApp = (): void => {
    TestBed.resetTestingModule();
    setup();
  };

  const completeDraft = (): ChecklistDraft => ({
    schemaVersion: '3.1',
    exportedAt: '2026-12-22T12:00:00.000Z',
    language: 'pt-BR',
    versionType: ChecklistVersionType.Complete,
    answers: COMPLETE_ANSWERS,
  });

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    storedKey = null;
    failComplete = false;
  });

  afterEach(async () => {
    await crypto.resetSessionKey();
    httpMock.verify();
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: registro remoto da Completa (v3, com perguntas só dela) restaurado com a Mínima ativa.
  // Objetivo: o catálogo da edição é carregado e ativado antes do parse, então 100% das respostas voltam e a
  // versão Completa é preservada; nada é regravado pela Mínima (nenhum PUT enquanto o schema não bate com a edição).
  it('should restore 100% of a Complete checklist from the cloud without any PUT', async () => {
    // Arrange
    setup();
    const answersJson = await buildRemoteAnswersJson();

    // Act
    const result = await restoreCloud(answersJson);

    // Assert
    expect(answersJson).toContain(fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID));
    expect(result.restored).toBe(true);
    expectAllCompleteAnswers();
    httpMock.expectNone(CURRENT_URL);
  });

  // Cenário: rascunho local cifrado da Completa restaurado com a Mínima ativa.
  // Objetivo: o restore local ativa a Completa antes do parse e preserva 100% das respostas e o versionType.
  it('should restore 100% of a Complete checklist from the local encrypted draft', async () => {
    // Arrange
    setup();
    await storeLocalCompleteDraft();

    // Act
    const result = await local.restore();

    // Assert
    expect(result.restored).toBe(true);
    expectAllCompleteAnswers();
  });

  // Cenário: JSON da Completa importado com a Mínima ativa (a Completa é preenchível).
  // Objetivo: o import resolve a edição do JSON, ativa o catálogo e preserva 100% das respostas.
  it('should import 100% of a Complete draft after activating its edition', async () => {
    // Arrange
    setup();
    await catalog.ensureEditionActive(ChecklistVersionType.Minimal);

    // Act
    await state.importDraftWithEdition(completeDraft());

    // Assert
    expectAllCompleteAnswers();
    expect(catalog.current()?.versionType).toBe(ChecklistVersionType.Complete);
  });

  // Cenário: JSON da Completa importado com a edição fora das preenchíveis (token sobrescrito só com a Mínima).
  // Objetivo: o import é recusado antes de tocar o catálogo; a Mínima segue ativa e o state intacto.
  it('should refuse a non-fillable edition import without activating its catalog', async () => {
    // Arrange
    setup([ChecklistVersionType.Minimal]);
    await catalog.ensureEditionActive(ChecklistVersionType.Minimal);
    const ensureSpy = jest.spyOn(catalog, 'ensureEditionActive');

    // Act
    await state.importDraftWithEdition(completeDraft());

    // Assert
    expect(ensureSpy).not.toHaveBeenCalled();
    expect(catalog.current()?.versionType).toBe(ChecklistVersionType.Minimal);
    expect(state.answers()).toEqual({});
    expect(state.versionType()).toBe(ChecklistVersionType.Minimal);
  });

  // Cenário: nuvem devolve a Completa e o adapter falha de verdade ao carregar o catálogo dela.
  // Objetivo: nada é parseado nem aplicado e o state segue Mínimo; o restore pode ser tentado de novo.
  it('should not apply a Complete remote when its catalog fails to load', async () => {
    // Arrange
    setup();
    const answersJson = await buildRemoteAnswersJson();
    restartApp(); // catálogo novo: o da Completa já carregado ficaria em cache
    failComplete = true;

    // Act
    const result = await restoreCloud(answersJson);

    // Assert
    expect(result).toEqual({ restored: false, savedAt: null });
    expect(state.answers()).toEqual({});
    expect(state.versionType()).toBe(ChecklistVersionType.Minimal);
  });

  // Cenário: rascunho local da Completa e falha real do catálogo dela no restore.
  // Objetivo: nada é restaurado e o rascunho cifrado continua guardado (sem perda de dados).
  it('should keep the local Complete draft stored when its catalog fails to load', async () => {
    // Arrange
    setup();
    await storeLocalCompleteDraft();
    restartApp(); // catálogo novo: o da Completa já carregado ficaria em cache
    failComplete = true;

    // Act
    const result = await local.restore();

    // Assert
    expect(result.restored).toBe(false);
    expect(local.hasStoredDraft()).toBe(true);
    expect(state.answers()).toEqual({});
  });

  // Cenário: corrida entre o restore da Completa e a página iniciando o schema da Mínima (`initializeSchema`).
  // Objetivo: o state recarrega o schema da Completa sozinho, sem laço, mantendo respostas, versão e a categoria ativa pelo UID.
  it('should reload the Complete schema when the Minimal one is initialized after a Complete restore', async () => {
    // Arrange
    setup();
    const answersJson = await buildRemoteAnswersJson();
    await restoreCloud(answersJson);
    const loadSpy = jest.spyOn(catalog, 'load');

    // Act
    state.initializeSchema(buildMinimalEditionSchema());
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();

    // Assert
    expect(state.schema()?.versionType).toBe(ChecklistVersionType.Complete);
    expect(catalog.current()?.versionType).toBe(ChecklistVersionType.Complete);
    expect(loadSpy).toHaveBeenCalledTimes(1);
    expect(state.totalItemsCount()).toBe(
      buildCompleteEditionSchema().groups.flatMap((g) => g.items).length,
    );
    expectAllCompleteAnswers();
    httpMock.expectNone(CURRENT_URL);
  });

  /** Resposta com "outro" de 121 caracteres, como as gravadas antes de o campo ser limitado. */
  const longOtherAnswers = (): Record<string, ItemResponseValue> => ({
    [EDITION_COMPLETE_ONLY_CHOICE_ID]: {
      selectedOptions: ['__other__'],
      otherText: 'a'.repeat(121),
    },
  });

  /** Salva na nuvem e confere que o PUT leva o "outro" já encurtado para 120 caracteres. */
  const expectNextSaveWithin120 = async (): Promise<void> => {
    const savePromise = cloud.save();
    await Promise.resolve();
    const put = httpMock.expectOne(CURRENT_URL);
    const sent = payload.parse(put.request.body.answersJson);
    expect(put.request.body.answersJson).not.toContain('a'.repeat(121));
    expect(sent[EDITION_COMPLETE_ONLY_CHOICE_ID].otherText).toBe('a'.repeat(120));
    put.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 9,
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        language: 'pt-BR',
        answersJson: put.request.body.answersJson,
        clientUpdatedAtUtc: '2026-12-22T12:00:00.000Z',
        version: 5,
        createdAt: '2026-12-22T12:00:00.000Z',
        updatedAt: '2026-12-22T12:00:00.000Z',
      },
    });
    expect((await savePromise).saved).toBe(true);
  };

  // Cenário: rascunho local, JSON importado e nuvem com "outro" de 121 caracteres.
  // Objetivo: o texto é encurtado para 120 ao carregar e o salvamento seguinte é aceito.
  it.each(['local draft', 'JSON import', 'cloud restore'])(
    'should shorten a 121 character other text loaded from the %s',
    async (source) => {
      // Arrange
      setup();
      await catalog.ensureEditionActive(ChecklistVersionType.Complete);
      state.setVersionType(ChecklistVersionType.Complete);
      const longAnswers = longOtherAnswers();

      // Act
      if (source === 'local draft') {
        local.initializeSessionKey();
        await crypto.getOrInitializeSessionKey();
        state.setItemAnswer(
          EDITION_COMPLETE_ONLY_CHOICE_ID,
          longAnswers[EDITION_COMPLETE_ONLY_CHOICE_ID],
        );
        await local.save();
        state.resetAllAnswers();
        local.resetRestoreAttempt();
        await local.restore();
      } else if (source === 'JSON import') {
        const validation = parseAndValidateDraftContent(
          JSON.stringify({ ...completeDraft(), answers: longAnswers }),
          '3.1',
        );
        await state.importDraftWithEdition(validation.draft!);
      } else {
        await restoreCloud(payload.serialize(longAnswers));
      }

      // Assert
      expect(state.answers()[EDITION_COMPLETE_ONLY_CHOICE_ID].otherText).toBe('a'.repeat(120));
      await expectNextSaveWithin120();
    },
  );

  // Cenário: Completa preenchida, salva (PUT), e depois restaurada por um app novo.
  // Objetivo: o PUT leva versionType 1 e respostas v3 com as perguntas só da Completa; o restore devolve 100% delas.
  it('should save a filled Complete checklist and restore 100% of it', async () => {
    // Arrange
    setup();
    await catalog.ensureEditionActive(ChecklistVersionType.Complete);
    state.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Complete,
      answers: COMPLETE_ANSWERS,
    });
    const savePromise = cloud.save();
    await Promise.resolve();
    await Promise.resolve();
    const put = httpMock.expectOne(CURRENT_URL);
    const sentBody = put.request.body as { versionType: number; answersJson: string };
    put.flush({}, { status: 500, statusText: 'Server Error' });
    await savePromise;
    restartApp();

    // Act
    const result = await restoreCloud(sentBody.answersJson);

    // Assert
    expect(sentBody.versionType).toBe(ChecklistVersionType.Complete);
    expect(sentBody.answersJson).toContain(fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID));
    expect(sentBody.answersJson).toContain(fixtureUid('question', EDITION_COMPLETE_ONLY_CHOICE_ID));
    expect(result.restored).toBe(true);
    expectAllCompleteAnswers();
  });
});
