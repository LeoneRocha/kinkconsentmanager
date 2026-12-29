import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { defer, of, throwError, Subject } from 'rxjs';
import { CloudChecklistDto } from '../models';
import { ChecklistVersionType } from '../models/enums';
import {
  buildCompleteEditionSchema,
  buildGroup,
  buildMinimalEditionSchema,
  buildSchema,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  fixtureUid,
} from '../testing/checklist-schema.fixtures';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import { settle } from '../testing/settle';
import { markAccountConsulted } from '../testing/account-consulted';
import { API_BASE_URL } from './base-data.service';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import {
  CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
  ChecklistCloudAutosaveService,
} from './checklist-cloud-autosave.service';
import { AuthService } from './auth.service';
import { ChecklistAutosaveService } from './checklist-autosave.service';
import {
  CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
  ChecklistLocalAutosaveService,
} from './checklist-local-autosave.service';
import { ChecklistStateService } from './checklist-state.service';
import { CryptoService } from './crypto.service';
import { TelemetryService } from './telemetry.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';
import {
  ChecklistItemOriginType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
} from '../models/enums';

const ACCOUNT_ID = 19;
const GUEST_DRAFT_KEY = resolveScopedStorageKey(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, null);
const ACCOUNT_DRAFT_KEY = resolveScopedStorageKey(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, ACCOUNT_ID);
const GUEST_ONLINE_ENABLED_KEY = resolveScopedStorageKey(
  CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
  null,
);

describe('ChecklistCloudAutosaveService', () => {
  let service: ChecklistCloudAutosaveService;
  let localAutosave: ChecklistLocalAutosaveService;
  let checklistState: ChecklistStateService;
  let cryptoService: CryptoService;
  let httpMock: HttpTestingController;
  let feedbackHost: UiFeedbackHostService;

  /** O mesmo que a entrada na conta faz com o que foi preenchido como visitante. */
  const enterAccount = (): void => {
    localAutosave.hasGuestAnswers = Object.keys(checklistState.answers()).length > 0;
    checklistState.ownerAccountId = ACCOUNT_ID;
  };
  const expectNoStoredDraft = (): void => {
    expect(localStorage.getItem(GUEST_DRAFT_KEY)).toBeNull();
    expect(localStorage.getItem(ACCOUNT_DRAFT_KEY)).toBeNull();
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
      ],
    });

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        cloudSyncConflictTitle: 'Conflito',
        cloudSyncConflictMessage: 'Escolha uma versão.',
        cloudSyncConflictUseOnline: 'Usar on-line',
        cloudSyncConflictUseLocal: 'Usar local',
      },
    });
    translate.use('pt-BR');

    service = TestBed.inject(ChecklistCloudAutosaveService);
    localAutosave = TestBed.inject(ChecklistLocalAutosaveService);
    checklistState = TestBed.inject(ChecklistStateService);
    cryptoService = TestBed.inject(CryptoService);
    httpMock = TestBed.inject(HttpTestingController);
    feedbackHost = TestBed.inject(UiFeedbackHostService);
    markAccountConsulted();
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: Salvamento on-line, conflito 409 com recarregamento remoto e exclusão via DELETE.
  // Objetivo: Validar atualização de remoteVersion, tratamento de 409 optando pela versão on-line e resetSessionState().
  it('should save online, handle 409 reload choice, persist enabled preference, and delete remotely', async () => {
    service.setEnabled(false);
    expect(service.isEnabled()).toBe(false);
    expect(localStorage.getItem(GUEST_ONLINE_ENABLED_KEY)).toBe('false');
    service.setEnabled(true);
    TestBed.inject(ChecklistCatalogService)['currentSignal'].set(
      buildSchema({ groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })] }),
    );

    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });

    const savePromise = service.save();
    await Promise.resolve();
    const put1 = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(put1.request.method).toBe('PUT');
    put1.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 1,
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: put1.request.body.answersJson,
        clientUpdatedAtUtc: '2026-11-27T12:00:00.000Z',
        version: 1,
        createdAt: '2026-11-27T12:00:00.000Z',
        updatedAt: '2026-11-27T12:00:00.000Z',
      },
    });

    const result1 = await savePromise;
    expect(result1.saved).toBe(true);
    expect(service.remoteVersion()).toBe(1);
    expect(localStorage.getItem(GUEST_DRAFT_KEY)).toBeNull();

    // Conflito 409 escolhendo "Usar on-line"
    jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(true));
    const conflictPromise = service.save();
    await Promise.resolve();
    const putConflict = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(putConflict.request.body.expectedVersion).toBe(1);
    putConflict.flush({}, { status: 409, statusText: 'Conflict' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    httpMock
      .expectOne('https://api.example.test/api/v1/checklists/current')
      .flush({}, { status: 500, statusText: 'Server Error' });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const reloadGet = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(reloadGet.request.method).toBe('GET');
    const serverDto: CloudChecklistDto = {
      id: 1,
      schemaVersion: '1.0.0',
      language: 'pt-BR',
      answersJson: '{"item_rope":{"primaryScale":"favorite"}}',
      clientUpdatedAtUtc: '2026-11-27T12:10:00.000Z',
      version: 4,
      status: 'InProgress',
      isComplete: false,
      completedAtUtc: null,
      isShareEnabled: false,
      shareToken: null,
      sharedAtUtc: null,
      createdAt: '2026-11-27T12:00:00.000Z',
      updatedAt: '2026-11-27T12:10:00.000Z',
    };
    reloadGet.flush({ isSuccess: true, statusCode: 200, data: serverDto });

    const conflictResult = await conflictPromise;
    expect(conflictResult.saved).toBe(false);
    expect(conflictResult.reloadedFromCloud).toBe(true);
    expect(service.remoteVersion()).toBe(4);
    expect(checklistState.answers()).toEqual({
      item_rope: {
        questionUid: fixtureUid('question', 'item_rope'),
        legacyId: 'item_rope',
        primaryScale: ChecklistScaleLevelType.Favorite,
      },
    });

    const deletePromise = service.deleteRemote();
    const delReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ isSuccess: true, statusCode: 200, data: true });
    expect(await deletePromise).toBe(true);
    expect(service.remoteVersion()).toBeNull();

    service.resetSessionState();
    expect(service.syncError()).toBe(false);
  });

  // Cenário: O serializador v2 omite respostas que o catálogo não reconhece.
  // Objetivo: Reportar só a contagem via telemetria, sem console.warn nem conteúdo das respostas.
  it('should track only the omitted answers count when the v2 payload drops answers', () => {
    const telemetry = TestBed.inject(TelemetryService);
    const trackSpy = jest.spyOn(telemetry, 'trackEvent').mockImplementation(() => undefined);
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest
      .spyOn(TestBed.inject(ChecklistAnswersPayloadService), 'serialize')
      .mockReturnValue('{"answers":{}}');

    const serialized = service['serializeAnswers']({
      item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });

    expect(serialized).toBe('{"answers":{}}');
    expect(trackSpy).toHaveBeenCalledWith('checklist_answers_omitted', { omittedCount: 1 });
    expect(warnSpy).not.toHaveBeenCalled();
  });

  // Cenário: Divergência entre rascunho local e registro na nuvem durante restauração no login.
  // Objetivo: Exibir modal de confirmação e aplicar a versão escolhida removendo o rascunho local do localStorage.
  it('should resolve divergent local draft vs cloud checklist via confirmation dialog', async () => {
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Curious });
    await localAutosave.save();
    expect(localAutosave.hasStoredDraft()).toBe(true);
    enterAccount();

    jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(true));
    const restorePromise = service.restore({ force: true });

    const getReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    getReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 2,
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        clientUpdatedAtUtc: '2026-11-27T12:20:00.000Z',
        version: 2,
        createdAt: '2026-11-27T12:00:00.000Z',
        updatedAt: '2026-11-27T12:20:00.000Z',
      },
    });

    const restored = await restorePromise;
    expect(restored.restored).toBe(true);
    expect(checklistState.answers()).toEqual({
      item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });
    expectNoStoredDraft();
    expect(service.remoteVersion()).toBe(2);
  });

  // Cenário: Rascunho local pendente é lido do estado em memória e reaplicado após a reordenação do catálogo.
  // Objetivo: Garantir que o activeGroupUid acompanhe o rascunho local (sem ir para a API) e prevaleça sobre o índice.
  it('should carry activeGroupUid in the local pending draft and apply it before the index', () => {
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
    checklistState.setActiveCategory(1);
    checklistState.setItemAnswer('item_alpha', { primaryScale: ChecklistScaleLevelType.Enjoy });

    const draftPromise = service['readPendingAnonymousDraft'](0, null);

    return draftPromise.then((draft) => {
      expect(draft?.activeGroupUid).toBe(fixtureUid('group', 'group_beta'));

      checklistState.resetAllAnswers();
      checklistState.initializeSchema(buildSchema({ groups: [...groups].reverse() }));
      service['ensureDraftAppliedToState'](draft!, TestBed.inject(AuthService).sessionVersion);

      expect(checklistState.activeCategoryIndex()).toBe(0);
      expect(checklistState.state().activeGroupUid).toBe(fixtureUid('group', 'group_beta'));
    });
  });

  it.each([
    ['v1 payload keyed by legacy id', '{"item_rope":{"primaryScale":"favorite"}}'],
    [
      'v2 payload keyed by question UID',
      JSON.stringify({
        formatVersion: 2,
        answers: {
          [fixtureUid('question', 'item_rope')]: {
            questionUid: fixtureUid('question', 'item_rope'),
            legacyId: 'item_rope',
            primaryScale: ChecklistScaleLevelType.Favorite,
          },
        },
      }),
    ],
  ])('should restore the remote checklist from a %s', async (_label, answersJson) => {
    // Cenário: a nuvem devolve o payload v1 (legado) ou v2 (por UID) com o catálogo carregado.
    // Objetivo: o estado local fica chaveado pelo ID legado com a resposta restaurada.
    const schema = buildSchema({
      groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
    });
    TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);
    checklistState.initializeSchema(schema);

    const restorePromise = service.restore({ force: true });
    httpMock.expectOne('https://api.example.test/api/v1/checklists/current').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 3,
        schemaVersion: '2.0',
        language: 'pt-BR',
        answersJson,
        clientUpdatedAtUtc: '2026-11-27T12:20:00.000Z',
        version: 3,
        createdAt: '2026-11-27T12:00:00.000Z',
        updatedAt: '2026-11-27T12:20:00.000Z',
      },
    });

    const restored = await restorePromise;
    expect(restored.restored).toBe(true);
    expect(Object.keys(checklistState.answers())).toEqual(['item_rope']);
    expect(checklistState.answers()['item_rope'].primaryScale).toBe(
      ChecklistScaleLevelType.Favorite,
    );
  });

  describe('versionType', () => {
    beforeEach(() => {
      // Sem adapter neste spec: o carregamento por edição é simulado (a ida e volta real está no spec de edição).
      jest
        .spyOn(TestBed.inject(ChecklistCatalogService), 'ensureEditionActive')
        .mockResolvedValue(undefined);
    });

    /** Responde o GET do registro atual com ou sem o campo `versionType`. */
    const flushRemote = (versionType?: ChecklistVersionType): void => {
      const getReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
      getReq.flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 5,
          schemaVersion: '3.1',
          ...(versionType === undefined ? {} : { versionType }),
          language: 'pt-BR',
          answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 3,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
    };

    // Cenário: checklist Mínima (valor 0) salvo na nuvem.
    // Objetivo: o PUT envia versionType 0 explicitamente (o zero é valor, nunca ausência).
    it('should send versionType 0 in the PUT body for the Minimal checklist', async () => {
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(
        buildSchema({ groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })] }),
      );
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });

      const savePromise = service.save();
      await Promise.resolve();
      const put = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
      expect(put.request.body.versionType).toBe(ChecklistVersionType.Minimal);
      expect(put.request.body.versionType).toBe(0);
      put.flush({}, { status: 500, statusText: 'Server Error' });
      await savePromise;
    });

    // Cenário: checklist de edição sem catálogo estático (UserCustom) em preenchimento.
    // Objetivo: não enviar o PUT (evita 400 Downgrade) e não marcar erro de sincronização.
    it('should not send the PUT for a version without catalog', async () => {
      checklistState.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.UserCustom,
        answers: {},
      });

      const result = await service.save();

      expect(result).toEqual({ saved: false, savedAt: null });
      expect(service.syncError()).toBe(false);
      httpMock.expectNone('https://api.example.test/api/v1/checklists/current');
    });

    /** Deixa o catálogo da Completa carregado e ativo, como após o carregamento por edição. */
    const activateCompleteCatalog = (): void => {
      const catalog = TestBed.inject(ChecklistCatalogService);
      catalog['currentSignal'].set(buildCompleteEditionSchema());
      catalog.activate(ChecklistVersionType.Complete);
    };

    // Cenário: checklist Completa restaurado da nuvem (versionType 1) com o catálogo da Completa ativo.
    // Objetivo: preservar o versionType 1, não avisar "edição não suportada" e salvar com versionType 1 e as perguntas novas em v3.
    it('should restore a Complete checklist as version 1 and save it with versionType 1', async () => {
      activateCompleteCatalog();
      const warningSpy = jest.spyOn(feedbackHost, 'warning');
      const restorePromise = service.restore({ force: true });
      flushRemote(ChecklistVersionType.Complete);
      await restorePromise;
      checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });

      const savePromise = service.save();
      await Promise.resolve();
      await Promise.resolve();
      const put = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
      const sent = JSON.parse(put.request.body.answersJson) as { answers: Record<string, unknown> };
      put.flush({}, { status: 500, statusText: 'Server Error' });
      await savePromise;

      expect(checklistState.versionType()).toBe(ChecklistVersionType.Complete);
      expect(checklistState.isVersionSupported()).toBe(true);
      expect(warningSpy).not.toHaveBeenCalled();
      expect(put.request.body.versionType).toBe(ChecklistVersionType.Complete);
      expect(Object.keys(sent.answers)).toContain(
        fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID),
      );
    });

    // Cenário: Completa em preenchimento, mas o catálogo ativo não é o dela (falha de carga) ou é o da Mínima (edição trocada).
    // Objetivo: o PUT é bloqueado, sem cair no formato legado v1 (que apagaria as respostas só da Completa); só a Mínima usa o v1.
    it.each([
      ['no catalog loaded', null],
      ['the Minimal catalog active', buildMinimalEditionSchema()],
    ])('should block the PUT for a Complete checklist with %s', async (_label, schema) => {
      checklistState.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        answers: {},
      });
      checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);

      const result = await service.save();

      expect(result).toEqual({ saved: false, savedAt: null });
      expect(service.syncError()).toBe(true);
      httpMock.expectNone('https://api.example.test/api/v1/checklists/current');
    });

    // Cenário: registro remoto com versionType desconhecido (99).
    // Objetivo: preservar o valor, avisar o usuário (i18n) e bloquear o envio.
    it('should preserve an unknown remote versionType, warn the user and block the PUT', async () => {
      const warningSpy = jest.spyOn(feedbackHost, 'warning');
      const restorePromise = service.restore({ force: true });
      flushRemote(99 as ChecklistVersionType);
      await restorePromise;

      expect(checklistState.versionType()).toBe(99);
      expect(checklistState.isVersionSupported()).toBe(false);
      expect(warningSpy).toHaveBeenCalledTimes(1);

      const result = await service.save();
      expect(result.saved).toBe(false);
      httpMock.expectNone('https://api.example.test/api/v1/checklists/current');
    });

    // Cenário: Completa (preenchível) com o catálogo da Mínima ativo, janela curta de descompasso.
    // Objetivo: o PUT não é enviado e o aviso de edição não suportada não aparece.
    it('should not warn when a fillable edition is only out of sync with the loaded schema', async () => {
      const warningSpy = jest.spyOn(feedbackHost, 'warning');
      checklistState.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        answers: {},
      });
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(buildMinimalEditionSchema());
      checklistState.initializeSchema(buildMinimalEditionSchema());

      const result = await service.save();

      expect(checklistState.isVersionSupported()).toBe(false);
      expect(result.saved).toBe(false);
      expect(warningSpy).not.toHaveBeenCalled();
      httpMock.expectNone('https://api.example.test/api/v1/checklists/current');
    });

    /** Prepara um rascunho local de edição não suportada (UserCustom, sem catálogo) com uma resposta, gravado no autosave local. */
    const seedUnsupportedLocalDraft = async (): Promise<void> => {
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(
        buildSchema({ groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })] }),
      );
      checklistState.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.UserCustom,
        answers: {},
      });
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Curious });
      await localAutosave.save();
      enterAccount();
    };

    // Cenário: sem registro remoto (404) e rascunho local de edição não suportada.
    // Objetivo: o envio é bloqueado, o aviso sai e o rascunho local permanece guardado.
    it('should warn and keep the local draft when the remote is missing and the version is unsupported', async () => {
      await seedUnsupportedLocalDraft();
      const warningSpy = jest.spyOn(feedbackHost, 'warning');

      const restorePromise = service.restore({ force: true });
      httpMock
        .expectOne('https://api.example.test/api/v1/checklists/current')
        .flush({}, { status: 404, statusText: 'Not Found' });
      await restorePromise;

      expect(warningSpy).toHaveBeenCalledTimes(1);
      expect(localAutosave.hasStoredDraft()).toBe(true);
    });

    // Cenário: conflito local x nuvem, usuário escolhe manter o local, mas a edição não é suportada.
    // Objetivo: nenhum PUT, aviso emitido e rascunho local não apagado (sem perda de dados).
    it('should keep the local draft when keeping local is blocked by an unsupported version', async () => {
      await seedUnsupportedLocalDraft();
      const warningSpy = jest.spyOn(feedbackHost, 'warning');
      jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(false));

      const restorePromise = service.restore({ force: true });
      flushRemote(ChecklistVersionType.Minimal);
      await restorePromise;

      expect(warningSpy).toHaveBeenCalledTimes(1);
      expect(localAutosave.hasStoredDraft()).toBe(true);
    });

    // Cenário: vários autosaves seguidos com edição não suportada.
    // Objetivo: o aviso sai uma única vez na sessão.
    it('should warn only once per session across repeated blocked saves', async () => {
      await seedUnsupportedLocalDraft();
      const warningSpy = jest.spyOn(feedbackHost, 'warning');

      await service.save();
      await service.save();

      expect(warningSpy).toHaveBeenCalledTimes(1);
    });

    // Cenário: registro remoto com versionType 1 e outro sem o campo (registro antigo).
    // Objetivo: o restore repassa o valor ao estado; sem o campo, vira Mínima.
    it.each([
      [ChecklistVersionType.Complete, ChecklistVersionType.Complete],
      [undefined, ChecklistVersionType.Minimal],
    ])('should restore remote versionType %p as %p', async (remoteValue, expected) => {
      const restorePromise = service.restore({ force: true });
      flushRemote(remoteValue);
      await restorePromise;

      expect(checklistState.versionType()).toBe(expected);
    });
  });

  describe('answers format v3', () => {
    const ROPE_UID = fixtureUid('question', 'item_rope');

    function loadRopeCatalog(): void {
      const schema = buildSchema({
        groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
      });
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);
      checklistState.initializeSchema(schema);
    }

    function remoteDto(answersJson: string): Record<string, unknown> {
      return {
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 5,
          schemaVersion: '2.0',
          language: 'pt-BR',
          answersJson,
          clientUpdatedAtUtc: '2026-11-27T12:20:00.000Z',
          version: 5,
          createdAt: '2026-11-27T12:00:00.000Z',
          updatedAt: '2026-11-27T12:20:00.000Z',
        },
      };
    }

    const REMOTE_V1 = '{"item_rope":{"primaryScale":"favorite"}}';
    const REMOTE_V2 = JSON.stringify({
      formatVersion: 2,
      answers: {
        [ROPE_UID]: {
          questionUid: ROPE_UID,
          legacyId: 'item_rope',
          primaryScale: ChecklistScaleLevelType.Favorite,
        },
      },
    });

    // Cenário: Salvamento on-line com o catálogo carregado.
    // Objetivo: O PUT envia answersJson v3 chaveado por questionUid.
    it('should send answersJson in v3 keyed by question UID on save', async () => {
      loadRopeCatalog();
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });

      const savePromise = service.save();
      await Promise.resolve();
      const put = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
      const sent = JSON.parse(put.request.body.answersJson);
      put.flush(remoteDto(put.request.body.answersJson));
      await savePromise;

      expect(sent.formatVersion).toBe(3);
      expect(Object.keys(sent.answers)).toEqual([ROPE_UID]);
      expect(sent.answers[ROPE_UID]).toMatchObject({
        legacyId: 'item_rope',
        primaryScale: ChecklistScaleLevelType.Enjoy,
      });
    });

    function mockCatalogLoad(result: unknown): jest.SpyInstance {
      return jest
        .spyOn(TestBed.inject(ChecklistCatalogService), 'load')
        .mockImplementation(() => result as never);
    }

    // Cenário: Respostas no estado e catálogo ainda não carregado no momento do PUT.
    // Objetivo: O PUT nunca envia answers vazio; aguarda o catálogo e então envia o v3 completo.
    it('should wait for the catalog and send a complete v3 payload', async () => {
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
      const schema = buildSchema({
        groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
      });
      const loadSpy = mockCatalogLoad(
        defer(() => {
          TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);
          return of(schema);
        }),
      );

      const savePromise = service.save();
      const put = await waitForPut();
      const sent = JSON.parse(put.request.body.answersJson);
      put.flush(remoteDto(put.request.body.answersJson));
      await savePromise;

      expect(loadSpy).toHaveBeenCalledTimes(1);
      expect(sent.formatVersion).toBe(3);
      expect(Object.keys(sent.answers)).toEqual([ROPE_UID]);
    });

    // Cenário: Respostas no estado e o carregamento do catálogo falha.
    // Objetivo: O PUT cai no mapa legado v1 em vez de enviar answers vazio.
    it('should fall back to the legacy v1 map when the catalog fails to load', async () => {
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
      mockCatalogLoad(throwError(() => new Error('catalog down')));

      const savePromise = service.save();
      const put = await waitForPut();
      const sent = JSON.parse(put.request.body.answersJson);
      put.flush(remoteDto(put.request.body.answersJson));
      await savePromise;

      expect(sent.formatVersion).toBeUndefined();
      expect(sent['item_rope']).toMatchObject({ primaryScale: ChecklistScaleLevelType.Enjoy });
    });

    async function waitForPut(): Promise<ReturnType<HttpTestingController['expectOne']>> {
      await new Promise((resolve) => setTimeout(resolve, 0));
      return httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    }

    // Cenário: A nuvem devolve a mesma resposta em v1 (por ID legado) e em v2 (por UID).
    // Objetivo: Os dois formatos geram exatamente o mesmo estado local.
    it('should produce the same state from a v1 GET and a v2 GET', async () => {
      loadRopeCatalog();

      const firstRestore = service.restore({ force: true });
      httpMock
        .expectOne('https://api.example.test/api/v1/checklists/current')
        .flush(remoteDto(REMOTE_V1));
      await firstRestore;
      const stateFromV1 = checklistState.answers();

      checklistState.resetAllAnswers();
      const secondRestore = service.restore({ force: true });
      httpMock
        .expectOne('https://api.example.test/api/v1/checklists/current')
        .flush(remoteDto(REMOTE_V2));
      await secondRestore;

      expect(checklistState.answers()).toEqual(stateFromV1);
      expect(Object.keys(stateFromV1)).toEqual(['item_rope']);
    });

    // Cenário: Rascunho local (por ID legado) e nuvem (v2 por UID) com o mesmo conteúdo.
    // Objetivo: Diferença só de forma não abre o diálogo de conflito e o rascunho local é descartado.
    it('should not prompt a conflict when local and remote differ only in shape', async () => {
      loadRopeCatalog();
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
      await localAutosave.save();
      enterAccount();
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm');

      const restorePromise = service.restore({ force: true });
      httpMock
        .expectOne('https://api.example.test/api/v1/checklists/current')
        .flush(remoteDto(REMOTE_V2));
      const result = await restorePromise;

      expect(confirmSpy).not.toHaveBeenCalled();
      expect(result.restored).toBe(true);
      expect(service.remoteVersion()).toBe(5);
      expectNoStoredDraft();
    });

    // Cenário: Rascunho local e nuvem com respostas realmente diferentes.
    // Objetivo: O diálogo de conflito ainda é exibido.
    it('should still prompt a conflict when the content really differs', async () => {
      loadRopeCatalog();
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Curious });
      await localAutosave.save();
      enterAccount();
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(true));

      const restorePromise = service.restore({ force: true });
      httpMock
        .expectOne('https://api.example.test/api/v1/checklists/current')
        .flush(remoteDto(REMOTE_V2));
      await restorePromise;

      expect(confirmSpy).toHaveBeenCalledTimes(1);
      expect(checklistState.answers()['item_rope'].primaryScale).toBe(
        ChecklistScaleLevelType.Favorite,
      );
    });
  });

  describe('first checklist prefill', () => {
    const COLLECTION_URL = 'https://api.example.test/api/v1/checklists';
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';
    const ROPE_UID = fixtureUid('question', 'item_rope');
    const PREFILLED_V2 = JSON.stringify({
      formatVersion: 2,
      answers: {
        [ROPE_UID]: {
          questionUid: ROPE_UID,
          legacyId: 'item_rope',
          origin: ChecklistItemOriginType.Base,
          reviewStatus: ChecklistReviewStatusType.Prefilled,
          primaryScale: ChecklistScaleLevelType.Enjoy,
        },
      },
    });

    function dto(answersJson: string, version: number): Record<string, unknown> {
      return {
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 7,
          schemaVersion: '2.0',
          language: 'pt-BR',
          answersJson,
          clientUpdatedAtUtc: '2026-12-14T12:00:00.000Z',
          version,
          createdAt: '2026-12-14T12:00:00.000Z',
          updatedAt: '2026-12-14T12:00:00.000Z',
        },
      };
    }

    function loadRopeCatalog(): void {
      const schema = buildSchema({
        groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
      });
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);
      checklistState.initializeSchema(schema);
    }

    // Cenário: usuário logado sem checklist na nuvem (GET 404).
    // Objetivo: o POST leva o cabeçalho v3, aplica prefilled e não conta no progresso.
    it('should POST without a custom format header and apply prefilled answers when there is no checklist', async () => {
      loadRopeCatalog();

      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      const post = httpMock.expectOne(COLLECTION_URL);
      expect(post.request.method).toBe('POST');
      expect(post.request.headers.has('X-KCM-Answers-Format')).toBe(false);
      post.flush(dto(PREFILLED_V2, 1));
      await restorePromise;

      expect(checklistState.answers()['item_rope']).toMatchObject({
        primaryScale: ChecklistScaleLevelType.Enjoy,
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });
      expect(checklistState.answeredItemsCount()).toBe(0);
      expect(service.remoteVersion()).toBe(1);
    });

    // Cenário: visitante escolheu a Completa, sem respostas, e a conta ainda não tem checklist.
    // Objetivo: o primeiro checklist da conta nasce na edição em uso.
    it('should create the first checklist in the edition in use', async () => {
      // Arrange
      loadRopeCatalog();
      checklistState.setVersionType(ChecklistVersionType.Complete);
      jest
        .spyOn(TestBed.inject(ChecklistCatalogService), 'ensureEditionActive')
        .mockResolvedValue();

      // Act
      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      const post = httpMock.expectOne(COLLECTION_URL);
      post.flush(dto(PREFILLED_V2, 1));
      await restorePromise;

      // Assert
      expect(post.request.body.versionType).toBe(ChecklistVersionType.Complete);
    });

    // Cenário: edição em uso Completa sem respostas e conta com respostas na Mínima.
    // Objetivo: as respostas da conta prevalecem.
    it('should let the account edition with answers prevail over the edition in use', async () => {
      // Arrange
      loadRopeCatalog();
      checklistState.setVersionType(ChecklistVersionType.Complete);
      jest
        .spyOn(TestBed.inject(ChecklistCatalogService), 'ensureEditionActive')
        .mockResolvedValue();

      // Act
      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(CURRENT_URL).flush(dto('{"item_rope":{"primaryScale":"favorite"}}', 3));
      await restorePromise;

      // Assert
      expect(checklistState.versionType()).toBe(ChecklistVersionType.Minimal);
    });

    // Cenário: o POST do primeiro checklist falha.
    // Objetivo: o usuário segue com o checklist vazio, sem bloqueio.
    it('should continue empty when the POST fails', async () => {
      loadRopeCatalog();

      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });
      const result = await restorePromise;

      expect(result.restored).toBe(false);
      expect(checklistState.answers()).toEqual({});
    });

    // Cenário: consulta à conta em andamento, com falha, repetida com sucesso e fim da sessão.
    // Objetivo: `isAccountChecked` só é verdadeiro depois de uma consulta concluída sem falha.
    it('should report the account as checked only after a successful lookup', async () => {
      loadRopeCatalog();
      expect(service.isAccountChecked()).toBe(false);

      const failedRestore = service.restore({ force: true });
      expect(service.isAccountChecked()).toBe(false);
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
      await failedRestore;
      expect(service.isAccountChecked()).toBe(false);

      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 404, statusText: 'Not Found' });
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      expect(service.isAccountChecked()).toBe(false);
      httpMock.expectOne(COLLECTION_URL).flush(dto(PREFILLED_V2, 1));
      await restorePromise;
      expect(service.isAccountChecked()).toBe(true);

      service.resetSessionState();
      expect(service.isAccountChecked()).toBe(false);
    });

    // Cenário: checklist já existe na nuvem.
    // Objetivo: nunca chama o POST nem pré-preenche; vale o conteúdo salvo.
    it('should not POST nor prefill when a checklist already exists', async () => {
      loadRopeCatalog();

      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(CURRENT_URL).flush(dto('{"item_rope":{"primaryScale":"favorite"}}', 3));
      await restorePromise;

      httpMock.expectNone(COLLECTION_URL);
      expect(checklistState.answers()['item_rope'].primaryScale).toBe(
        ChecklistScaleLevelType.Favorite,
      );
      expect(checklistState.answers()['item_rope'].reviewStatus).toBeUndefined();
    });
  });

  describe('account answers not applied to the state', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';
    const ANSWERS = '{"item_rope":{"primaryScale":"favorite"}}';

    function remoteDto(answersJson: string, schemaVersion = '2.0'): Record<string, unknown> {
      return {
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 7,
          schemaVersion,
          language: 'pt-BR',
          answersJson,
          clientUpdatedAtUtc: '2026-12-14T12:00:00.000Z',
          version: 3,
          createdAt: '2026-12-14T12:00:00.000Z',
          updatedAt: '2026-12-14T12:00:00.000Z',
        },
      };
    }

    async function restoreWith(answersJson: string, schemaVersion?: string): Promise<void> {
      const schema = buildSchema({
        groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
      });
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);
      checklistState.initializeSchema(schema);
      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(CURRENT_URL).flush(remoteDto(answersJson, schemaVersion));
      await restorePromise;
    }

    // Cenário: a conta tem respostas que o app não consegue aplicar (schema não aceito, JSON ilegível ou chaves
    // desconhecidas).
    // Objetivo: a conta não é dada como consultada, para o estado vazio não passar por conta sem respostas.
    it.each([
      ['unaccepted schema version', ANSWERS, '9.9'],
      ['unreadable JSON', '{"item_rope":', '2.0'],
      ['unrecognized keys', '{"item_unknown":{"primaryScale":"favorite"}}', '2.0'],
    ])(
      'should not report the account as checked with %s',
      async (_label, answersJson, schemaVersion) => {
        // Act
        await restoreWith(answersJson, schemaVersion);

        // Assert
        expect(checklistState.hasUserContent()).toBe(false);
        expect(service.isAccountChecked()).toBe(false);
      },
    );

    // Cenário: registro remoto sem respostas ou só com o pré-preenchimento do perfil.
    // Objetivo: continua contando como conta sem respostas.
    it.each([
      ['an empty record', '{"formatVersion":3,"answers":{}}'],
      [
        'a prefill only record',
        '{"formatVersion":2,"answers":{"item_rope":{"primaryScale":"enjoy","reviewStatus":"prefilled"}}}',
      ],
    ])('should report the account as checked with %s', async (_label, answersJson) => {
      // Act
      await restoreWith(answersJson);

      // Assert
      expect(checklistState.hasUserContent()).toBe(false);
      expect(service.isAccountChecked()).toBe(true);
    });

    // Cenário: depois de uma consulta com respostas não aplicadas, o registro remoto é excluído.
    // Objetivo: a marca é zerada junto com o registro.
    it('should clear the unapplied mark when the remote checklist is deleted', async () => {
      // Arrange
      await restoreWith(ANSWERS, '9.9');

      // Act
      const deletion = service.deleteRemote();
      httpMock.expectOne(CURRENT_URL).flush({ isSuccess: true, statusCode: 200, data: true });
      await deletion;

      // Assert
      expect(service.isAccountChecked()).toBe(true);
    });

    // Cenário: nova consulta traz o registro em um formato que o app aplica.
    // Objetivo: a marca da consulta anterior não permanece.
    it('should clear the unapplied mark on a new lookup', async () => {
      // Arrange
      await restoreWith(ANSWERS, '9.9');

      // Act
      await restoreWith(ANSWERS);

      // Assert
      expect(checklistState.hasUserContent()).toBe(true);
      expect(service.isAccountChecked()).toBe(true);
    });
  });

  // Cenário: "Iniciar novo" adota a versão do registro criado.
  // Objetivo: a conta conta como consultada e uma nova restauração não faz outra consulta.
  it('should treat the account as checked after adopting a started version', async () => {
    // Act
    service.adoptStartedVersion(1);
    const result = await service.restore();

    // Assert
    expect(service.isAccountChecked()).toBe(true);
    expect(service.remoteVersion()).toBe(1);
    expect(result.fromMemory).toBe(true);
    httpMock.expectNone(() => true);
  });

  describe('stored draft equal to the account record', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';
    const ROPE = '{"item_rope":{"primaryScale":"favorite"}}';

    beforeEach(() => {
      const catalog = TestBed.inject(ChecklistCatalogService);
      jest.spyOn(catalog, 'ensureEditionActive').mockImplementation((versionType) => {
        catalog['currentSignal'].set(editionSchema(versionType));
        catalog.activate(versionType);
        return Promise.resolve();
      });
    });

    function editionSchema(versionType: ChecklistVersionType) {
      return versionType === ChecklistVersionType.Complete
        ? buildCompleteEditionSchema()
        : buildMinimalEditionSchema();
    }

    async function openEdition(versionType: ChecklistVersionType): Promise<void> {
      await TestBed.inject(ChecklistCatalogService).ensureEditionActive(versionType);
      checklistState.initializeSchema(editionSchema(versionType));
      checklistState.setVersionType(versionType);
    }

    /** Grava o rascunho cifrado do visitante e volta ao estado de um app recém-aberto, sem respostas em memória. */
    async function storeDraft(versionType: ChecklistVersionType): Promise<void> {
      await openEdition(versionType);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      await localAutosave.save();
      checklistState.resetAllAnswers();
      await openEdition(ChecklistVersionType.Minimal);
      enterAccount();
    }

    function flushRemote(
      versionType: ChecklistVersionType,
      answersJson = ROPE,
      schemaVersion = '3.1',
    ): void {
      httpMock.expectOne(CURRENT_URL).flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 5,
          schemaVersion,
          versionType,
          language: 'pt-BR',
          answersJson,
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 6,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
    }

    async function restoreRemote(
      versionType: ChecklistVersionType,
      answersJson?: string,
      schemaVersion?: string,
    ): Promise<boolean> {
      const restorePromise = service.restore({ force: true });
      await settle();
      flushRemote(versionType, answersJson, schemaVersion);
      return (await restorePromise).restored;
    }

    // Cenário: rascunho cifrado de visitante igual ao registro da conta, com o estado sem respostas.
    // Objetivo: as respostas vão para o estado, a versão remota é adotada e só então o rascunho é apagado.
    it.each([
      ['Minimal', ChecklistVersionType.Minimal],
      ['Complete', ChecklistVersionType.Complete],
    ])('should apply the equal content to an empty state (%s)', async (_label, versionType) => {
      // Arrange
      await storeDraft(versionType);

      // Act
      const restored = await restoreRemote(versionType);

      // Assert
      expect(restored).toBe(true);
      expect(checklistState.answers()['item_rope'].primaryScale).toBe(
        ChecklistScaleLevelType.Favorite,
      );
      expect(checklistState.versionType()).toBe(versionType);
      expect(service.remoteVersion()).toBe(6);
      expect(service.isAccountChecked()).toBe(true);
      expectNoStoredDraft();
    });

    // Cenário: o visitante já tinha subido para a Completa e a conta ainda está na Mínima, com as mesmas respostas.
    // Objetivo: a edição do rascunho não é rebaixada.
    it('should keep the higher draft edition when applying the equal content', async () => {
      // Arrange
      await storeDraft(ChecklistVersionType.Complete);

      // Act
      await restoreRemote(ChecklistVersionType.Minimal);

      // Assert
      expect(checklistState.versionType()).toBe(ChecklistVersionType.Complete);
      expect(Object.keys(checklistState.answers())).toEqual(['item_rope']);
    });

    // Cenário: depois de adotar o conteúdo igual, a pessoa responde outra pergunta.
    // Objetivo: o PUT leva todas as respostas, e não só a nova.
    it('should send every answer on the next save', async () => {
      // Arrange
      await storeDraft(ChecklistVersionType.Complete);
      await restoreRemote(ChecklistVersionType.Complete);
      checklistState.initializeSchema(buildCompleteEditionSchema());
      checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
        primaryScale: ChecklistScaleLevelType.Curious,
      });

      // Act
      const savePromise = service.save();
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush({}, { status: 500, statusText: 'Server Error' });
      await savePromise;

      // Assert
      expect(put.request.body.expectedVersion).toBe(6);
      expect(Object.keys(JSON.parse(put.request.body.answersJson).answers)).toEqual([
        fixtureUid('question', 'item_rope'),
        fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID),
      ]);
    });

    // Cenário: as respostas já estão em memória e são iguais às da conta.
    // Objetivo: o estado não é reescrito.
    it('should not rewrite answers that are already in memory', async () => {
      // Arrange
      await openEdition(ChecklistVersionType.Minimal);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      const before = checklistState.answers();

      // Act
      const restored = await restoreRemote(ChecklistVersionType.Minimal);

      // Assert
      expect(restored).toBe(true);
      expect(checklistState.answers()).toBe(before);
      expect(service.remoteVersion()).toBe(6);
    });

    // Cenário: o registro da conta tem um schema que o app não aplica.
    // Objetivo: nada chega ao estado, então o rascunho local é mantido.
    it('should keep the stored draft when the content cannot be applied', async () => {
      // Arrange
      await storeDraft(ChecklistVersionType.Minimal);

      // Act
      const restored = await restoreRemote(ChecklistVersionType.Minimal, ROPE, '9.9');

      // Assert
      expect(restored).toBe(false);
      expect(checklistState.answers()).toEqual({});
      expect(localAutosave.hasStoredDraft()).toBe(true);
      expect(service.isAccountChecked()).toBe(false);
    });

    // Cenário: conflito 409 e a versão on-line escolhida só tem chaves que o app não reconhece.
    // Objetivo: a recarga recalcula a marca de respostas não aplicadas.
    it('should not report the account as checked after reloading unapplied answers', async () => {
      // Arrange
      await restoreRemote(ChecklistVersionType.Minimal);
      jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(true));
      const unknown = '{"item_unknown":{"primaryScale":"favorite"}}';

      // Act
      const savePromise = service.save();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 409, statusText: 'Conflict' });
      await settle();
      flushRemote(ChecklistVersionType.Minimal, unknown);
      await settle();
      flushRemote(ChecklistVersionType.Minimal, unknown);
      await savePromise;

      // Assert
      expect(checklistState.answers()).toEqual({});
      expect(service.isAccountChecked()).toBe(false);
    });
  });

  describe('equal content with the base origin only on the account', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';

    async function restoreAgainst(
      edition: ChecklistVersionType,
      remoteEntry: Record<string, unknown>,
    ): Promise<jest.SpyInstance> {
      const catalog = TestBed.inject(ChecklistCatalogService);
      jest.spyOn(catalog, 'ensureEditionActive').mockImplementation(() => {
        catalog['currentSignal'].set(buildMinimalEditionSchema());
        return Promise.resolve();
      });
      catalog['currentSignal'].set(buildMinimalEditionSchema());
      checklistState.initializeSchema(buildMinimalEditionSchema());
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      checklistState.setVersionType(edition);
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(true));

      const restorePromise = service.restore({ force: true });
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 5,
          schemaVersion: '3.1',
          versionType: ChecklistVersionType.Minimal,
          language: 'pt-BR',
          answersJson: JSON.stringify({ item_rope: remoteEntry }),
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 6,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
      await restorePromise;
      return confirmSpy;
    }

    // Cenário: o rascunho não tem `origin` e a conta tem a origem base, na mesma edição e com o rascunho na Completa.
    // Objetivo: conteúdo igual não abre conflito.
    it.each([
      ['same edition', ChecklistVersionType.Minimal],
      ['Complete draft over a Minimal account', ChecklistVersionType.Complete],
    ])('should not open a conflict for equal content (%s)', async (_label, edition) => {
      // Act
      const confirmSpy = await restoreAgainst(edition, { primaryScale: 'favorite', origin: 0 });

      // Assert
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(service.remoteVersion()).toBe(6);
    });

    // Cenário: a conta difere de fato: outra resposta, pré-preenchimento ou outra origem.
    // Objetivo: continua abrindo o conflito.
    it.each([
      ['another answer', { primaryScale: 'hard_limit', origin: 0 }],
      ['a prefilled entry', { primaryScale: 'favorite', origin: 0, reviewStatus: 'prefilled' }],
      ['a custom origin', { primaryScale: 'favorite', origin: 'custom' }],
    ])('should still open a conflict for %s', async (_label, remoteEntry) => {
      // Act
      const confirmSpy = await restoreAgainst(ChecklistVersionType.Minimal, remoteEntry);

      // Assert
      expect(confirmSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('view mode sync', () => {
    const url = 'https://api.example.test/api/v1/checklists/current';
    const remoteAt = '2999-01-01T00:00:00.000Z';
    const answersJson = (scale: number, mode: number | null, at = remoteAt): string =>
      JSON.stringify({
        formatVersion: 3,
        answers: {
          [fixtureUid('question', 'item_rope')]: { legacyId: 'item_rope', primaryScale: scale },
        },
        ...(mode === null ? {} : { viewMode: mode, viewModeUpdatedAt: at }),
      });
    const dto = (json: string, version = 2): CloudChecklistDto => ({
      id: 1,
      schemaVersion: '1.0.0',
      language: 'pt-BR',
      answersJson: json,
      clientUpdatedAtUtc: '2026-12-01T00:00:00.000Z',
      version,
      status: 'InProgress',
      isComplete: false,
      completedAtUtc: null,
      isShareEnabled: false,
      shareToken: null,
      sharedAtUtc: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
    const ok = (data: CloudChecklistDto) => ({ isSuccess: true, statusCode: 200, data });
    const flushMacrotask = () => new Promise((resolve) => setTimeout(resolve, 0));

    beforeEach(() => {
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(
        buildSchema({ groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })] }),
      );
      jest
        .spyOn(TestBed.inject(ChecklistCatalogService), 'ensureEditionActive')
        .mockResolvedValue(undefined as never);
    });

    const restoreWith = async (json: string) => {
      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(url).flush(ok(dto(json)));
      return restorePromise;
    };

    const saveAndCapture = async () => {
      const savePromise = service.save();
      await flushMacrotask();
      const put = httpMock.expectOne(url);
      put.flush(ok(dto(put.request.body.answersJson, 3)));
      await savePromise;
      return JSON.parse(put.request.body.answersJson);
    };

    // Cenário: Envio com e sem modo escolhido.
    // Objetivo: O par só vai quando há modo com data.
    it('should send the pair only after a mode was chosen', async () => {
      // Arrange
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });

      // Act
      const withoutMode = await saveAndCapture();
      checklistState.setViewMode('classic');
      const withMode = await saveAndCapture();

      // Assert
      expect(withoutMode).not.toHaveProperty('viewMode');
      expect(withoutMode).not.toHaveProperty('viewModeUpdatedAt');
      expect(withMode.viewMode).toBe(0);
      expect(typeof withMode.viewModeUpdatedAt).toBe('string');
    });

    // Cenário: Restauração apenas com o registro remoto, com modo, sem modo (BE antigo) e sem respostas.
    // Objetivo: Aplicar o remoto quando há modo e respostas; senão manter o local.
    it('should adopt the remote mode when restoring from the cloud only', async () => {
      // Arrange
      const json = answersJson(1, 3);

      // Act
      await restoreWith(json);

      // Assert
      expect(checklistState.viewMode()).toBe('full');
    });

    it.each([
      ['there is no mode (older API)', () => answersJson(1, null)],
      [
        'there are no answers',
        () =>
          JSON.stringify({
            formatVersion: 3,
            answers: {},
            viewMode: 3,
            viewModeUpdatedAt: remoteAt,
          }),
      ],
    ])('should keep the local mode when %s', async (_label, json) => {
      // Arrange
      checklistState.setViewMode('classic');

      // Act
      await restoreWith(json());

      // Assert
      expect(checklistState.viewMode()).toBe('classic');
    });

    // Cenário: Local e remoto têm as mesmas respostas e só o modo difere.
    // Objetivo: Não abrir o diálogo de conflito e adotar o modo mais recente.
    it('should not open the conflict dialog when only the mode differs', async () => {
      // Arrange
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
      checklistState.setViewMode('classic');
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm');

      // Act
      await restoreWith(answersJson(ChecklistScaleLevelType.Enjoy, 3));

      // Assert
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(checklistState.viewMode()).toBe('full');
    });

    // Cenário: Conflito de respostas resolvido por "usar on-line".
    // Objetivo: Aplicar também o modo remoto.
    it('should adopt the remote mode when the online version wins the conflict', async () => {
      // Arrange
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Curious });
      jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(true));

      // Act
      await restoreWith(answersJson(ChecklistScaleLevelType.Enjoy, 1));

      // Assert
      expect(checklistState.viewMode()).toBe('quick_fill');
    });

    // Cenário: Conflito resolvido por "usar local", com o modo remoto mais novo.
    // Objetivo: Aplicar o modo antes do envio, para o PUT já levá-lo.
    it('should apply the newer remote mode before uploading the local answers', async () => {
      // Arrange
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Curious });
      checklistState.setViewMode('classic');
      jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(false));

      // Act
      const restorePromise = service.restore({ force: true });
      httpMock.expectOne(url).flush(ok(dto(answersJson(ChecklistScaleLevelType.Enjoy, 2))));
      await flushMacrotask();
      const put = httpMock.expectOne(url);
      put.flush(ok(dto(put.request.body.answersJson, 3)));
      await restorePromise;

      // Assert
      expect(JSON.parse(put.request.body.answersJson)).toMatchObject({
        viewMode: 2,
        viewModeUpdatedAt: remoteAt,
      });
    });

    // Cenário: Conflito 409 no salvamento com recarga do registro remoto.
    // Objetivo: A recarga aplica o modo; a resposta de um salvamento nunca aplica.
    it('should apply the mode on reload but never from a save response', async () => {
      // Arrange
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Curious });
      // Act
      const firstSave = service.save();
      await flushMacrotask();
      httpMock.expectOne(url).flush(ok(dto(answersJson(1, 3), 3)));
      await firstSave;
      const afterSave = checklistState.viewMode();

      jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(true));
      const conflict = service.save();
      await flushMacrotask();
      httpMock.expectOne(url).flush({}, { status: 409, statusText: 'Conflict' });
      await flushMacrotask();
      // Respostas remotas diferentes: a comparação abre o diálogo e a recarga aplica o registro.
      httpMock.expectOne(url).flush(ok(dto(answersJson(1, 3), 4)));
      await flushMacrotask();
      httpMock.expectOne(url).flush(ok(dto(answersJson(1, 3), 4)));
      await conflict;

      // Assert
      expect(afterSave).toBe('stepper');
      expect(checklistState.viewMode()).toBe('full');
    });

    // Cenário: Registro remoto só com entradas sem conteúdo real (metadados) e com modo.
    // Objetivo: Não trocar o modo local.
    it('should keep the local mode when the remote answers carry no content', async () => {
      // Arrange
      checklistState.setViewMode('classic');
      const json = JSON.stringify({
        formatVersion: 3,
        answers: { [fixtureUid('question', 'item_rope')]: { legacyId: 'item_rope' } },
        viewMode: 3,
        viewModeUpdatedAt: remoteAt,
      });

      // Act
      await restoreWith(json);

      // Assert
      expect(checklistState.viewMode()).toBe('classic');
    });

    describe('409 with the same answers', () => {
      const olderAt = '2000-01-01T00:00:00.000Z';

      const conflictWith = async (remoteJson: string) => {
        const savePromise = service.save();
        await flushMacrotask();
        httpMock.expectOne(url).flush({}, { status: 409, statusText: 'Conflict' });
        await flushMacrotask();
        httpMock.expectOne(url).flush(ok(dto(remoteJson, 16)));
        await flushMacrotask();
        return savePromise;
      };

      beforeEach(() => {
        checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
        checklistState.setViewMode('classic');
      });

      // Cenário: Aparelho desatualizado troca só o modo, e a escolha dele é a mais nova.
      // Objetivo: Sem diálogo, reenviar uma única vez com a versão remota.
      it('should resend once with the new version when the local mode is newer', async () => {
        // Arrange
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm');
        const json = answersJson(ChecklistScaleLevelType.Enjoy, 3, olderAt);

        // Act
        const savePromise = service.save();
        await flushMacrotask();
        httpMock.expectOne(url).flush({}, { status: 409, statusText: 'Conflict' });
        await flushMacrotask();
        httpMock.expectOne(url).flush(ok(dto(json, 16)));
        await flushMacrotask();
        const retry = httpMock.expectOne(url);
        retry.flush(ok(dto(retry.request.body.answersJson, 17)));
        const result = await savePromise;

        // Assert
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(retry.request.method).toBe('PUT');
        expect(retry.request.body.expectedVersion).toBe(16);
        expect(JSON.parse(retry.request.body.answersJson).viewMode).toBe(0);
        expect(result.saved).toBe(true);
        expect(service.remoteVersion()).toBe(17);
        expect(checklistState.viewMode()).toBe('classic');
      });

      // Cenário: O modo da conta é o mais novo.
      // Objetivo: Adotar o remoto em silêncio, sem reenviar.
      it('should adopt the newer remote mode without resending', async () => {
        // Arrange
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm');

        // Act
        const result = await conflictWith(answersJson(ChecklistScaleLevelType.Enjoy, 3));

        // Assert
        httpMock.expectNone(url);
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(result.saved).toBe(true);
        expect(service.remoteVersion()).toBe(16);
        expect(checklistState.viewMode()).toBe('full');
      });

      // Cenário: As respostas também divergem.
      // Objetivo: Manter o diálogo de conflito.
      it('should keep the conflict dialog when the answers differ', async () => {
        // Arrange
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(false));

        // Act
        const savePromise = service.save();
        await flushMacrotask();
        httpMock.expectOne(url).flush({}, { status: 409, statusText: 'Conflict' });
        await flushMacrotask();
        httpMock
          .expectOne(url)
          .flush(ok(dto(answersJson(ChecklistScaleLevelType.Favorite, 3, olderAt), 16)));
        await flushMacrotask();
        const overwrite = httpMock.expectOne(url);
        overwrite.flush(ok(dto(overwrite.request.body.answersJson, 17)));
        await savePromise;

        // Assert
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(overwrite.request.body.expectedVersion).toBeNull();
      });

      // Cenário: O registro remoto é de outra edição, ainda que as respostas coincidam.
      // Objetivo: Não resolver em silêncio e manter o diálogo de conflito.
      it('should keep the conflict dialog when the remote edition differs', async () => {
        // Arrange
        const catalog = TestBed.inject(ChecklistCatalogService);
        jest.spyOn(catalog, 'ensureEditionActive').mockImplementation(() => {
          catalog['currentSignal'].set(
            buildSchema({
              versionType: ChecklistVersionType.Complete,
              groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
            }),
          );
          catalog.activate(ChecklistVersionType.Complete);
          return Promise.resolve();
        });
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(false));
        const remote = {
          ...dto(answersJson(ChecklistScaleLevelType.Enjoy, 3, olderAt), 16),
          versionType: ChecklistVersionType.Complete,
        };

        // Act
        const savePromise = service.save();
        await flushMacrotask();
        httpMock.expectOne(url).flush({}, { status: 409, statusText: 'Conflict' });
        await flushMacrotask();
        httpMock.expectOne(url).flush(ok(remote));
        await flushMacrotask();
        const overwrite = httpMock.expectOne(url);
        overwrite.flush(ok(dto(overwrite.request.body.answersJson, 17)));
        await savePromise;

        // Assert
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(overwrite.request.body.expectedVersion).toBeNull();
        expect(overwrite.request.body.versionType).toBe(ChecklistVersionType.Complete);
      });

      // Cenário: O reenvio também recebe 409.
      // Objetivo: Uma única nova tentativa, sem loop e sem diálogo.
      it('should not loop when the retry conflicts again', async () => {
        // Arrange
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm');

        // Act
        const savePromise = service.save();
        await flushMacrotask();
        httpMock.expectOne(url).flush({}, { status: 409, statusText: 'Conflict' });
        await flushMacrotask();
        httpMock
          .expectOne(url)
          .flush(ok(dto(answersJson(ChecklistScaleLevelType.Enjoy, 3, olderAt), 16)));
        await flushMacrotask();
        httpMock.expectOne(url).flush({}, { status: 409, statusText: 'Conflict' });
        const result = await savePromise;
        await flushMacrotask();

        // Assert
        httpMock.expectNone(url);
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(result.saved).toBe(false);
        expect(service.syncError()).toBe(true);
      });
    });
  });

  // Cenário: FE-T15 — Estado remoto sem shareAllowPartnerExport e revogação/limpeza de link.
  // Objetivo: Nunca tratar campo ausente como bloqueado; padrão e retorno após revogar são sempre true.
  it('should default shareAllowPartnerExport to true when missing from remote or after revoke', async () => {
    // Arrange
    const remoteWithoutField: CloudChecklistDto = {
      id: 99,
      schemaVersion: '1.0.0',
      language: 'pt-BR',
      answersJson: '{}',
      clientUpdatedAtUtc: '2026-12-24T12:00:00.000Z',
      version: 1,
      status: 'Completed',
      isComplete: true,
      completedAtUtc: '2026-12-24T12:00:00.000Z',
      isShareEnabled: true,
      shareToken: '11111111-1111-4111-8111-111111111111',
      sharedAtUtc: '2026-12-24T12:00:00.000Z',
      createdAt: '2026-12-24T12:00:00.000Z',
      updatedAt: '2026-12-24T12:00:00.000Z',
    };

    // Act & Assert — campo ausente
    service['applyShareState'](remoteWithoutField);
    expect(service.shareAllowPartnerExport()).toBe(true);

    // Act & Assert — bloqueio explícito via DTO
    service['applyShareDto']({
      shareToken: '11111111-1111-4111-8111-111111111111',
      isShareEnabled: true,
      sharedAtUtc: '2026-12-24T12:00:00.000Z',
      status: 'Completed',
      label: 'link',
      expiresAtUtc: null,
      canEditShareMetadata: false,
      allowPartnerExport: false,
    });
    expect(service.shareAllowPartnerExport()).toBe(false);

    // Act & Assert — revogação volta para true
    const revokePromise = service.revokeShareToken();
    httpMock
      .expectOne('https://api.example.test/api/v1/checklists/current/share')
      .flush({ isSuccess: true, statusCode: 200, data: true });
    await revokePromise;
    expect(service.shareAllowPartnerExport()).toBe(true);
  });
  describe('responses of an ended session', () => {
    const API = 'https://api.example.test/api/v1/checklists/current';
    const envelope = (data: unknown): Record<string, unknown> => ({
      isSuccess: true,
      statusCode: 200,
      data,
    });
    const share = {
      shareToken: 'token-of-previous-account',
      sharedAtUtc: '2026-12-20T12:00:00.000Z',
      expiresAtUtc: null,
      label: 'label',
      isShareEnabled: true,
      status: 'InProgress' as const,
      canEditShareMetadata: true,
      includeProfile: true,
      allowPartnerExport: false,
    };
    const endSession = (): void => TestBed.inject(AuthService).clearSession();
    const answerPending = (body: unknown): void =>
      httpMock.match(() => true).forEach((request) => request.flush(envelope(body)));

    // Cenário: a sessão termina com o POST ou PATCH do link em voo.
    // Objetivo: o link de uma conta não aparece para a seguinte.
    it.each([
      ['generate', (): Promise<boolean> => service.generateShareToken()],
      ['update', (): Promise<boolean> => service.updateShareMetadata({ label: 'label' })],
    ])('should not apply a late share %s response', async (_name, call) => {
      const pending = call();
      endSession();
      answerPending(share);

      expect(await pending).toBe(false);
      expect(service.shareToken()).toBeNull();
      expect(service.isShareEnabled()).toBe(false);
    });

    // Cenário: a sessão termina com a revogação ou a exclusão em voo, e outra conta já tem o próprio estado.
    // Objetivo: a resposta atrasada não apaga a versão nem o link da conta atual.
    it.each([
      ['revoke', (): Promise<boolean> => service.revokeShareToken()],
      ['delete', (): Promise<boolean> => service.deleteRemote()],
    ])('should not clear the current state with a late %s response', async (_name, call) => {
      const pending = call();
      endSession();
      service.adoptStartedVersion(8);
      service['applyShareDto'](share);
      answerPending(true);

      expect(await pending).toBe(false);
      expect(service.remoteVersion()).toBe(8);
      expect(service.shareToken()).toBe(share.shareToken);
    });

    // Cenário: a recarga da conta falha depois que a sessão terminou.
    // Objetivo: o erro de uma sessão encerrada não marca a seguinte como sem sincronia.
    it('should not flag a sync error for a reload of an ended session', async () => {
      const pending = service['reloadRemoteChecklist']();
      endSession();
      httpMock.expectOne(API).flush({}, { status: 500, statusText: 'Server Error' });

      await pending;

      expect(service.syncError()).toBe(false);
    });

    // Cenário: no login há rascunho local e a consulta falha antes de ele terminar de ser lido.
    // Objetivo: a falha é tratada, sem rejeição solta.
    it('should not leave the lookup failure unhandled while the draft is read', async () => {
      const unhandled = jest.fn();
      process.on('unhandledRejection', unhandled);
      let release: () => void = () => undefined;
      jest.spyOn(service as never, 'readPendingAnonymousDraft').mockImplementation(
        (() =>
          new Promise((resolve) => {
            release = (): void => resolve(null);
          })) as never,
      );

      const restoring = service.restore();
      httpMock.expectOne(API).flush({}, { status: 500, statusText: 'Server Error' });
      await new Promise((resolve) => setTimeout(resolve, 0));
      release();
      await restoring;
      process.off('unhandledRejection', unhandled);

      expect(unhandled).not.toHaveBeenCalled();
      expect(service.hasRestoreFailed()).toBe(true);
    });
  });

  describe('save failures and conflicts', () => {
    const API = 'https://api.example.test/api/v1/checklists/current';
    const notSaved = { saved: false, savedAt: null };
    const settleRequests = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 0));
    const endSession = (): void => TestBed.inject(AuthService).clearSession();
    const fail = async (status: number): Promise<void> => {
      httpMock.expectOne(API).flush({}, { status, statusText: 'Error' });
      await settleRequests();
    };

    beforeEach(() => {
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(
        buildSchema({ groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })] }),
      );
      checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    });

    // Cenário: a sessão termina com o primeiro envio em voo, que depois falha.
    // Objetivo: sem diálogo, recarga nem sinal de erro para a sessão seguinte.
    it.each([409, 500])(
      'should stop when the session ends during the upload (%s)',
      async (status) => {
        // Arrange
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm');
        const pending = service.save();
        await settleRequests();

        // Act
        endSession();
        await fail(status);

        // Assert
        expect(await pending).toEqual(notSaved);
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(service.syncError()).toBe(false);
        httpMock.expectNone(API);
      },
    );

    // Cenário: a sessão termina durante a comparação das respostas após o 409.
    // Objetivo: nenhum diálogo é aberto.
    it('should stop when the session ends while comparing the answers', async () => {
      // Arrange
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm');
      const pending = service.save();
      await settleRequests();
      await fail(409);

      // Act
      endSession();
      await fail(500);

      // Assert
      expect(await pending).toEqual(notSaved);
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(service.syncError()).toBe(false);
      httpMock.expectNone(API);
    });

    // Cenário: a sessão termina com o diálogo de conflito aberto.
    // Objetivo: nem recarga nem reenvio, qualquer que seja a escolha.
    it.each([true, false])(
      'should stop when the session ends while the dialog is open (%s)',
      async (useOnline) => {
        // Arrange
        const choice = new Subject<boolean>();
        jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(choice);
        const pending = service.save();
        await settleRequests();
        await fail(409);
        await fail(500);

        // Act
        endSession();
        choice.next(useOnline);
        choice.complete();

        // Assert
        expect(await pending).toEqual(notSaved);
        expect(service.syncError()).toBe(false);
        httpMock.expectNone(API);
      },
    );

    // Cenário: a sessão termina durante a recarga da versão on-line.
    // Objetivo: o resultado não informa recarga.
    it('should not report a reload when the session ends during it', async () => {
      // Arrange
      jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(true));
      const pending = service.save();
      await settleRequests();
      await fail(409);
      await fail(500);

      // Act
      endSession();
      await fail(500);

      // Assert
      expect(await pending).toEqual(notSaved);
      expect(service.syncError()).toBe(false);
    });

    // Cenário: falha diferente de 409.
    // Objetivo: marca o erro sem abrir o conflito.
    it('should flag a sync error for a non conflict failure', async () => {
      // Arrange
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm');
      const pending = service.save();
      await settleRequests();

      // Act
      await fail(500);

      // Assert
      expect(await pending).toEqual(notSaved);
      expect(service.syncError()).toBe(true);
      expect(confirmSpy).not.toHaveBeenCalled();
      httpMock.expectNone(API);
    });

    // Cenário: o usuário mantém a versão local e o reenvio falha.
    // Objetivo: uma única tentativa, com erro sinalizado.
    it('should flag a sync error when overwriting with the local version fails', async () => {
      // Arrange
      jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(false));
      const pending = service.save();
      await settleRequests();
      await fail(409);
      await fail(500);

      // Act
      await fail(500);

      // Assert
      expect(await pending).toEqual(notSaved);
      expect(service.syncError()).toBe(true);
      httpMock.expectNone(API);
    });

    // Cenário: salvamento forçado com versão remota conhecida.
    // Objetivo: o envio vai sem versão esperada.
    it('should send no expected version when forcing the overwrite', async () => {
      // Arrange
      service.adoptStartedVersion(5);

      // Act
      const pending = service.save({ forceOverwrite: true });
      await settleRequests();
      const put = httpMock.expectOne(API);
      put.flush({}, { status: 500, statusText: 'Error' });
      await pending;

      // Assert
      expect(put.request.body.expectedVersion).toBeNull();
    });
  });

  describe('edition sync matrix', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';
    const COLLECTION_URL = 'https://api.example.test/api/v1/checklists';
    const ROPE = '{"item_rope":{"primaryScale":"favorite"}}';

    beforeEach(() => {
      const catalog = TestBed.inject(ChecklistCatalogService);
      jest.spyOn(catalog, 'ensureEditionActive').mockImplementation((versionType) => {
        catalog['currentSignal'].set(editionSchema(versionType));
        catalog.activate(versionType);
        return Promise.resolve();
      });
    });

    function editionSchema(versionType: ChecklistVersionType) {
      if (versionType === ChecklistVersionType.Complete) {
        return buildCompleteEditionSchema();
      }
      if (versionType === ChecklistVersionType.Simplified) {
        return { ...buildCompleteEditionSchema(), versionType: ChecklistVersionType.Simplified };
      }
      return buildMinimalEditionSchema();
    }

    async function openEdition(versionType: ChecklistVersionType): Promise<void> {
      await TestBed.inject(ChecklistCatalogService).ensureEditionActive(versionType);
      checklistState.initializeSchema(editionSchema(versionType));
      checklistState.setVersionType(versionType);
    }

    async function storeDraft(versionType: ChecklistVersionType): Promise<void> {
      await openEdition(versionType);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      await localAutosave.save();
      checklistState.resetAllAnswers();
      await openEdition(ChecklistVersionType.Minimal);
      enterAccount();
    }

    function flushRemote(versionType: ChecklistVersionType, answersJson = ROPE): void {
      httpMock.expectOne(CURRENT_URL).flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 5,
          schemaVersion: '3.1',
          versionType,
          language: 'pt-BR',
          answersJson,
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 6,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
    }

    async function restoreRemote(versionType: ChecklistVersionType): Promise<void> {
      const restorePromise = service.restore({ force: true });
      await settle();
      flushRemote(versionType);
      await restorePromise;
    }

    // Cenário: rascunho 0 ou 4 e conta na Completa, mesmas respostas.
    // Objetivo: adota a edição da conta, como hoje em 0 e 1.
    it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Simplified])(
      'should adopt the Complete account edition over a draft in %s',
      async (draftEdition) => {
        // Arrange
        await storeDraft(draftEdition);
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm');

        // Act
        await restoreRemote(ChecklistVersionType.Complete);

        // Assert
        expect(checklistState.versionType()).toBe(ChecklistVersionType.Complete);
        expect(confirmSpy).not.toHaveBeenCalled();
      },
    );

    // Cenário: rascunho na Completa e conta em 0 ou 4, mesmas respostas.
    // Objetivo: a migração pendente continua valendo; a conta em 4 não rebaixa o rascunho em 1.
    it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Simplified])(
      'should keep a Complete draft when the account is still %s',
      async (accountEdition) => {
        // Arrange
        await storeDraft(ChecklistVersionType.Complete);
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm');

        // Act
        await restoreRemote(accountEdition);

        // Assert
        expect(checklistState.versionType()).toBe(ChecklistVersionType.Complete);
        expect(Object.keys(checklistState.answers())).toEqual(['item_rope']);
        expect(confirmSpy).not.toHaveBeenCalled();
      },
    );

    // Cenário: rascunho 0 e conta 4, ou o inverso, mesmo com respostas iguais.
    // Objetivo: abre o diálogo de conflito com o aviso de substituição.
    it.each([
      [ChecklistVersionType.Minimal, ChecklistVersionType.Simplified],
      [ChecklistVersionType.Simplified, ChecklistVersionType.Minimal],
    ])(
      'should open the conflict dialog for incompatible editions %s and %s',
      async (draftEdition, accountEdition) => {
        // Arrange
        await storeDraft(draftEdition);
        const confirmSpy = jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(true));

        // Act
        await restoreRemote(accountEdition);

        // Assert
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(confirmSpy.mock.calls[0][0].message).toContain(
          'checklistEditionConflictReplaceHint',
        );
        // Esc ou clique fora não podem valer como "manter deste aparelho".
        expect(confirmSpy.mock.calls[0][0].disableClose).toBe(true);
        expect(checklistState.versionType()).toBe(accountEdition);
      },
    );

    // Cenário: conflito 0 vs 4 e a pessoa mantém o deste aparelho.
    // Objetivo: start-new na edição do rascunho e só então o PUT; se o start-new falhar, o rascunho fica.
    it('should start a new checklist in the draft edition before uploading the kept local copy', async () => {
      // Arrange
      await storeDraft(ChecklistVersionType.Simplified);
      jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
      const restorePromise = service.restore({ force: true });
      await settle();
      flushRemote(ChecklistVersionType.Minimal);
      for (let attempt = 0; attempt < 10; attempt++) {
        await settle();
      }

      // Act
      const created = httpMock.expectOne(COLLECTION_URL);
      created.flush({
        isSuccess: true,
        statusCode: 201,
        data: {
          id: 9,
          schemaVersion: '3.1',
          versionType: ChecklistVersionType.Simplified,
          language: 'pt-BR',
          answersJson: '{}',
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 1,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
      for (let attempt = 0; attempt < 10; attempt++) {
        await settle();
      }
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 9,
          schemaVersion: '3.1',
          versionType: ChecklistVersionType.Simplified,
          language: 'pt-BR',
          answersJson: ROPE,
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 2,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
      await restorePromise;

      // Assert
      expect(created.request.method).toBe('POST');
      expect(created.request.body.versionType).toBe(ChecklistVersionType.Simplified);
      expect(put.request.body.versionType).toBe(ChecklistVersionType.Simplified);
      expect(checklistState.versionType()).toBe(ChecklistVersionType.Simplified);
    });

    it('should keep the stored draft when start-new fails on an incompatible conflict', async () => {
      // Arrange
      await storeDraft(ChecklistVersionType.Minimal);
      jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
      const warningSpy = jest.spyOn(feedbackHost, 'warning');
      const restorePromise = service.restore({ force: true });
      await settle();
      flushRemote(ChecklistVersionType.Simplified);
      for (let attempt = 0; attempt < 10; attempt++) {
        await settle();
      }

      // Act
      httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });
      await restorePromise;

      // Assert
      expect(localAutosave.hasStoredDraft()).toBe(true);
      expect(service.syncError()).toBe(true);
      expect(warningSpy.mock.calls).toEqual([['ui.checklistEditionReplaceFailed']]);
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: conflito 0 vs 4 com respostas em memória e falha do start-new.
    // Objetivo: erro sinalizado, respostas mantidas e edição, schema e catálogo na edição do aparelho.
    it('should keep edition and catalog coherent when start-new fails with answers in memory', async () => {
      // Arrange
      await openEdition(ChecklistVersionType.Minimal);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      enterAccount();
      jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
      const restorePromise = service.restore({ force: true });
      await settle();
      flushRemote(ChecklistVersionType.Simplified, '{"item_rope":{"primaryScale":"enjoy"}}');
      for (let attempt = 0; attempt < 10; attempt++) {
        await settle();
      }

      // Act
      httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });
      await restorePromise;

      // Assert
      expect(service.syncError()).toBe(true);
      expect(checklistState.versionType()).toBe(ChecklistVersionType.Minimal);
      expect(TestBed.inject(ChecklistCatalogService).current()?.versionType).toBe(
        ChecklistVersionType.Minimal,
      );
      expect(checklistState.answers()['item_rope'].primaryScale).toBe(
        ChecklistScaleLevelType.Favorite,
      );
      httpMock.expectNone(CURRENT_URL);
    });

    function flushSaved(versionType: ChecklistVersionType): number | undefined {
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 5,
          schemaVersion: '3.1',
          versionType,
          language: 'pt-BR',
          answersJson: ROPE,
          clientUpdatedAtUtc: '2026-12-20T12:00:00.000Z',
          version: 7,
          createdAt: '2026-12-20T12:00:00.000Z',
          updatedAt: '2026-12-20T12:00:00.000Z',
        },
      });
      return put.request.body.versionType;
    }

    // Cenário: rascunho 0 ou 4, conta na Completa com respostas diferentes e a pessoa mantém o deste aparelho.
    // Objetivo: o PUT leva a edição da conta, sem rebaixar.
    it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Simplified])(
      'should upload a kept %s draft in the Complete account edition',
      async (draftEdition) => {
        // Arrange
        await storeDraft(draftEdition);
        jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
        const restorePromise = service.restore({ force: true });
        await settle();
        flushRemote(ChecklistVersionType.Complete, '{"item_rope":{"primaryScale":"enjoy"}}');
        for (let attempt = 0; attempt < 10; attempt++) {
          await settle();
        }

        // Act
        const sentEdition = flushSaved(ChecklistVersionType.Complete);
        await restorePromise;

        // Assert
        expect(sentEdition).toBe(ChecklistVersionType.Complete);
        expect(checklistState.versionType()).toBe(ChecklistVersionType.Complete);
        expect(TestBed.inject(ChecklistCatalogService).current()?.versionType).toBe(
          ChecklistVersionType.Complete,
        );
      },
    );

    // Cenário: o PUT volta 400 por troca de edição, há conflito e o envio da versão deste aparelho dá certo.
    // Objetivo: o salvamento é informado como feito.
    it('should report saved when the upload after an edition change succeeds', async () => {
      // Arrange
      await openEdition(ChecklistVersionType.Minimal);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
      const savePromise = service.save();
      await settle();
      httpMock
        .expectOne(CURRENT_URL)
        .flush(
          { isSuccess: false, messageKey: 'Validation.Checklist.VersionType.Downgrade' },
          { status: 400, statusText: 'Bad Request' },
        );
      await settle();
      flushRemote(ChecklistVersionType.Complete, '{"item_rope":{"primaryScale":"enjoy"}}');
      for (let attempt = 0; attempt < 10; attempt++) {
        await settle();
      }

      // Act
      flushSaved(ChecklistVersionType.Complete);
      const result = await savePromise;

      // Assert
      expect(result).toEqual({ saved: true, savedAt: '2026-12-20T12:00:00.000Z' });
    });

    // Cenário: 409 no salvamento, aparelho em 0 ou 4, conta na Completa e a pessoa mantém o deste aparelho.
    // Objetivo: o reenvio vai na edição da conta, com todas as respostas do aparelho.
    it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Simplified])(
      'should overwrite after a 409 in the Complete account edition from %s',
      async (localEdition) => {
        // Arrange
        await openEdition(localEdition);
        checklistState.setItemAnswer('item_rope', {
          primaryScale: ChecklistScaleLevelType.Enjoy,
        });
        if (localEdition === ChecklistVersionType.Simplified) {
          checklistState.setItemAnswer('item_complete_only', {
            primaryScale: ChecklistScaleLevelType.HardLimit,
          });
        }
        const localAnswers = checklistState.answers();
        jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
        const savePromise = service.save();
        await settle();
        httpMock.expectOne(CURRENT_URL).flush({}, { status: 409, statusText: 'Conflict' });
        await settle();
        flushRemote(ChecklistVersionType.Complete);
        for (let attempt = 0; attempt < 10; attempt++) {
          await settle();
        }

        // Act
        const put = httpMock.expectOne(CURRENT_URL);
        put.flush({}, { status: 500, statusText: 'Server Error' });
        await savePromise;

        // Assert
        expect(put.request.body.versionType).toBe(ChecklistVersionType.Complete);
        expect(checklistState.answers()).toEqual(localAnswers);
        const sent = JSON.parse(put.request.body.answersJson) as { answers: object };
        expect(Object.keys(sent.answers)).toHaveLength(Object.keys(localAnswers).length);
      },
    );

    // Cenário: conflito 0 vs 4, "manter deste aparelho" e falha do start-new; o autosave automático roda em seguida.
    // Objetivo: nada é reenviado sozinho até uma ação da pessoa (nova resposta ou salvar).
    it.each(['new answer', 'manual save'])(
      'should suspend the automatic resend after start-new fails until a %s',
      async (action) => {
        // Arrange
        Object.defineProperty(TestBed.inject(AuthService), 'isAuthenticated', {
          value: signal(true),
        });
        const autosave = TestBed.inject(ChecklistAutosaveService);
        service.setEnabled(true);
        await storeDraft(ChecklistVersionType.Minimal);
        jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
        const restorePromise = service.restore({ force: true });
        await settle();
        flushRemote(ChecklistVersionType.Simplified);
        for (let attempt = 0; attempt < 10; attempt++) {
          await settle();
        }
        httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });
        await restorePromise;

        // Act
        const automatic = await autosave.saveIfDirty();
        await settle();
        httpMock.expectNone(CURRENT_URL);
        if (action === 'new answer') {
          checklistState.setItemAnswer('item_rope', {
            primaryScale: ChecklistScaleLevelType.Enjoy,
          });
        }
        const resumed = action === 'new answer' ? autosave.saveIfDirty() : autosave.saveNow();
        await settle();

        // Assert
        expect(automatic).toBe(false);
        expect(service.syncError()).toBe(true);
        httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
        await resumed;
      },
    );

    // Cenário: falha comum de rede no envio.
    // Objetivo: o autosave automático continua tentando sozinho.
    it('should keep retrying automatically after an ordinary failure', async () => {
      // Arrange
      Object.defineProperty(TestBed.inject(AuthService), 'isAuthenticated', {
        value: signal(true),
      });
      const autosave = TestBed.inject(ChecklistAutosaveService);
      service.setEnabled(true);
      await openEdition(ChecklistVersionType.Minimal);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Enjoy,
      });
      const first = autosave.saveIfDirty();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
      await first;

      // Act
      const second = autosave.saveIfDirty();
      await settle();

      // Assert
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
      expect(await second).toBe(false);
    });

    // Cenário: 409 entre 0 e 4, "manter deste aparelho" e falha do start-new.
    // Objetivo: avisa na hora, uma única vez.
    it('should warn once when start-new fails after a 409', async () => {
      // Arrange
      await openEdition(ChecklistVersionType.Minimal);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Enjoy,
      });
      jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
      const warningSpy = jest.spyOn(feedbackHost, 'warning');
      const savePromise = service.save();
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 409, statusText: 'Conflict' });
      await settle();
      flushRemote(ChecklistVersionType.Simplified);
      for (let attempt = 0; attempt < 10; attempt++) {
        await settle();
      }

      // Act
      httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });
      await savePromise;

      // Assert
      expect(warningSpy.mock.calls).toEqual([['ui.checklistEditionReplaceFailed']]);
    });

    // Cenário: a sessão termina com o start-new em voo, na restauração ou depois de um 409.
    // Objetivo: a sessão seguinte não recebe o erro nem o aviso da anterior.
    it.each(['restore', '409'])(
      'should not flag or warn when the session ends during start-new (%s)',
      async (path) => {
        // Arrange
        jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(false));
        const warningSpy = jest.spyOn(feedbackHost, 'warning');
        let pending: Promise<unknown>;
        if (path === 'restore') {
          await storeDraft(ChecklistVersionType.Minimal);
          pending = service.restore({ force: true });
          await settle();
        } else {
          await openEdition(ChecklistVersionType.Minimal);
          checklistState.setItemAnswer('item_rope', {
            primaryScale: ChecklistScaleLevelType.Enjoy,
          });
          pending = service.save();
          await settle();
          httpMock.expectOne(CURRENT_URL).flush({}, { status: 409, statusText: 'Conflict' });
          await settle();
        }
        flushRemote(ChecklistVersionType.Simplified);
        for (let attempt = 0; attempt < 10; attempt++) {
          await settle();
        }
        const startNew = httpMock.expectOne(COLLECTION_URL);

        // Act
        TestBed.inject(AuthService).clearSession();
        startNew.flush({}, { status: 500, statusText: 'Server Error' });
        await pending;

        // Assert
        expect(service.syncError()).toBe(false);
        expect(warningSpy).not.toHaveBeenCalled();
        httpMock.expectNone(CURRENT_URL);
      },
    );

    // Cenário: o PUT volta 400 porque outro aparelho mudou a edição da conta.
    // Objetivo: relê a conta e segue a tabela, sem repetir o envio.
    it('should reread the account after a 400 edition change without retrying the PUT', async () => {
      // Arrange
      await openEdition(ChecklistVersionType.Minimal);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      const confirmSpy = jest.spyOn(feedbackHost, 'confirm');

      // Act
      const savePromise = service.save();
      await settle();
      httpMock
        .expectOne(CURRENT_URL)
        .flush(
          { isSuccess: false, messageKey: 'Validation.Checklist.VersionType.Downgrade' },
          { status: 400, statusText: 'Bad Request' },
        );
      await settle();
      flushRemote(ChecklistVersionType.Complete);
      const result = await savePromise;

      // Assert
      expect(result.saved).toBe(false);
      expect(checklistState.versionType()).toBe(ChecklistVersionType.Complete);
      expect(confirmSpy).not.toHaveBeenCalled();
      httpMock.expectNone(CURRENT_URL);
    });
  });
});
