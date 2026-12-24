import { TelemetryService } from './telemetry.service';
import {
  ChecklistItemOriginType,
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';
import { of } from 'rxjs';
import { ChecklistDraft } from '../models';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { settle } from '../testing/settle';
import {
  buildEditionCatalogAdapter,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  EDITION_SHARED_ITEM_ID,
  fixtureUid,
} from '../testing/checklist-schema.fixtures';
import { AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';
import { ChecklistAutosaveService } from './checklist-autosave.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistCloudAutosaveService } from './checklist-cloud-autosave.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';
import { ChecklistLocalAutosaveService } from './checklist-local-autosave.service';
import { ChecklistSessionService } from './checklist-session.service';
import { ChecklistStateService } from './checklist-state.service';

const COLLECTION_URL = 'https://api.example.test/api/v1/checklists';
const CURRENT_URL = `${COLLECTION_URL}/current`;
const ROPE_UID = fixtureUid('question', 'item_rope');

function createdDto(answersJson: string): Record<string, unknown> {
  return {
    isSuccess: true,
    statusCode: 201,
    data: {
      id: 9,
      schemaVersion: '2.0',
      language: 'pt-BR',
      answersJson,
      clientUpdatedAtUtc: '2026-12-14T12:00:00.000Z',
      version: 1,
      createdAt: '2026-12-14T12:00:00.000Z',
      updatedAt: '2026-12-14T12:00:00.000Z',
    },
  };
}

const PREFILLED_V3 = JSON.stringify({
  formatVersion: 3,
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

describe('ChecklistSessionService', () => {
  let service: ChecklistSessionService;
  let state: ChecklistStateService;
  let httpMock: HttpTestingController;
  let isAuthenticated: boolean;
  let catalog: ChecklistCatalogService;
  let autosave: ChecklistAutosaveService;
  let feedback: UiFeedbackHostService;
  let confirmSpy: jest.SpyInstance;
  let successSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    isAuthenticated = true;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        {
          provide: AuthService,
          useValue: { isAuthenticated: () => isAuthenticated, user: () => null },
        },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: buildEditionCatalogAdapter(),
          multi: true,
        },
      ],
    });

    catalog = TestBed.inject(ChecklistCatalogService);
    await catalog.ensureEditionActive(ChecklistVersionType.Minimal);
    state = TestBed.inject(ChecklistStateService);
    state.initializeSchema(catalog.current()!);
    autosave = TestBed.inject(ChecklistAutosaveService);
    jest.spyOn(autosave, 'clearLocalOnly').mockResolvedValue();
    feedback = TestBed.inject(UiFeedbackHostService);
    confirmSpy = jest.spyOn(feedback, 'confirm').mockReturnValue(of(true));
    successSpy = jest.spyOn(feedback, 'success').mockReturnValue();
    errorSpy = jest.spyOn(feedback, 'error').mockReturnValue();

    service = TestBed.inject(ChecklistSessionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // O efeito do perfil busca o perfil quando logado; não é o objeto destes testes.
    httpMock.match((req) => req.url.endsWith('/api/v1/profile'));
    httpMock.verify();
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: usuário logado escolhe "Iniciar novo".
  // Objetivo: o POST não leva cabeçalho customizado de formato e a resposta prefilled é aplicada, sem contar no progresso.
  it('should POST without a custom format header and apply prefilled answers when logged in', async () => {
    const promise = service.startNew(ChecklistVersionType.Minimal);

    const req = httpMock.expectOne(COLLECTION_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.has('X-KCM-Answers-Format')).toBe(false);
    req.flush(createdDto(PREFILLED_V3));

    expect(await promise).toBe(true);
    expect(state.answers()['item_rope']).toMatchObject({
      primaryScale: ChecklistScaleLevelType.Enjoy,
      reviewStatus: ChecklistReviewStatusType.Prefilled,
    });
    expect(state.answeredItemsCount()).toBe(0);
  });

  // Cenário: visitante ou modo local inicia novo.
  // Objetivo: D-16, nenhuma chamada HTTP e nenhum pré-preenchimento.
  it('should not call the API nor prefill for guests (D-16)', async () => {
    isAuthenticated = false;

    const result = await service.startNew(ChecklistVersionType.Minimal);

    httpMock.expectNone(COLLECTION_URL);
    expect(result).toBe(true);
    expect(state.answers()).toEqual({});
  });

  // Cenário: o POST falha com 500.
  // Objetivo: o usuário não é bloqueado pelo pré-preenchimento e o checklist segue vazio.
  it('should continue empty when the POST fails', async () => {
    const promise = service.startNew(ChecklistVersionType.Minimal);

    httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });

    expect(await promise).toBe(false);
    expect(state.answers()).toEqual({});
  });

  // Cenário: o perfil muda depois que o checklist recebeu a cópia pré-preenchida.
  // Objetivo: D-14, o checklist aberto mantém a cópia e não é sobrescrito.
  it('should keep the prefilled copy when a later profile prefill arrives (D-14)', async () => {
    const promise = service.startNew(ChecklistVersionType.Minimal);
    httpMock.expectOne(COLLECTION_URL).flush(createdDto(PREFILLED_V3));
    await promise;

    state.applyPrefill({
      item_rope: {
        primaryScale: ChecklistScaleLevelType.HardLimit,
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      },
    });

    expect(state.answers()['item_rope'].primaryScale).toBe(ChecklistScaleLevelType.Enjoy);
  });

  // Cenário: "Iniciar novo" on-line com respostas e o POST falha.
  // Objetivo: nada é apagado e a telemetria leva só o número da edição, sem contagem de respostas.
  it('should keep the answers when the online start new fails', async () => {
    // Arrange
    state.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    const track = jest.spyOn(TestBed.inject(TelemetryService), 'trackEvent');

    // Act
    const promise = service.startNew(ChecklistVersionType.Minimal);
    httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });
    const result = await promise;

    // Assert
    expect(result).toBe(false);
    expect(state.answers()['item_rope'].primaryScale).toBe(ChecklistScaleLevelType.Favorite);
    expect(track).toHaveBeenCalledWith('checklist_started_new', {
      mode: 'online',
      status: 'error',
      versionType: ChecklistVersionType.Minimal,
    });
  });

  // Cenário: autosave pedido enquanto o POST do "Iniciar novo" está em voo.
  // Objetivo: o início é exclusivo; o autosave é recusado e nenhum PUT sai.
  it('should run start new exclusively with the autosave', async () => {
    // Arrange
    state.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });

    // Act
    const promise = service.startNew(ChecklistVersionType.Minimal);
    const savingDuringPost = autosave.isSaving();
    const saved = await autosave.saveNow();
    httpMock.expectOne(COLLECTION_URL).flush(createdDto(PREFILLED_V3));
    await promise;

    // Assert
    expect(savingDuringPost).toBe(true);
    expect(saved).toBe(false);
    expect(autosave.isSaving()).toBe(false);
    httpMock.expectNone(CURRENT_URL);
  });

  // Cenário: sincronização em erro e pedido de novo preenchimento com confirmação.
  // Objetivo: recusado sem diálogo, sem HTTP e sem tocar nas respostas.
  it('should refuse start new while the sync is failing', async () => {
    // Arrange
    state.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    TestBed.inject(ChecklistCloudAutosaveService)['syncErrorSignal'].set(true);

    // Act
    const result = await service.startNewWithConfirmation(ChecklistVersionType.Minimal);

    // Assert
    expect(result).toBe('unsynced');
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(Object.keys(state.answers())).toEqual(['item_rope']);
    httpMock.expectNone(COLLECTION_URL);
  });

  // Cenário: "Iniciar novo" na mesma edição Completa.
  // Objetivo: o checklist continua na Completa (o reset não rebaixa para a Mínima).
  it('should stay on the Complete edition when starting new on it', async () => {
    // Arrange
    isAuthenticated = false;
    await service.startNew(ChecklistVersionType.Complete);
    state.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });

    // Act
    const result = await service.startNew(ChecklistVersionType.Complete);

    // Assert
    expect(result).toBe(true);
    expect(state.versionType()).toBe(ChecklistVersionType.Complete);
    expect(state.schema()?.versionType).toBe(ChecklistVersionType.Complete);
    expect(state.answers()).toEqual({});
  });

  describe('edition upgrade and start new', () => {
    const COMPLETE_ONLY_UID = fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID);

    /** Resposta do PUT: a Completa salva, com uma pergunta nova pré-preenchida pelo servidor. */
    const upgradedDto = (): Record<string, unknown> => ({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 9,
        schemaVersion: '2.0',
        versionType: ChecklistVersionType.Complete,
        language: 'pt-BR',
        answersJson: JSON.stringify({
          formatVersion: 3,
          answers: {
            [ROPE_UID]: {
              questionUid: ROPE_UID,
              legacyId: EDITION_SHARED_ITEM_ID,
              primaryScale: ChecklistScaleLevelType.HardLimit,
            },
            [COMPLETE_ONLY_UID]: {
              questionUid: COMPLETE_ONLY_UID,
              legacyId: EDITION_COMPLETE_ONLY_ITEM_ID,
              origin: ChecklistItemOriginType.Base,
              reviewStatus: ChecklistReviewStatusType.Prefilled,
              primaryScale: ChecklistScaleLevelType.Curious,
            },
          },
        }),
        clientUpdatedAtUtc: '2026-12-22T12:00:00.000Z',
        version: 4,
        createdAt: '2026-12-22T12:00:00.000Z',
        updatedAt: '2026-12-22T12:00:00.000Z',
      },
    });

    const answerRope = (): void =>
      state.setItemAnswer(EDITION_SHARED_ITEM_ID, { primaryScale: ChecklistScaleLevelType.Enjoy });

    const expectStillMinimal = (): void => {
      expect(state.versionType()).toBe(ChecklistVersionType.Minimal);
      expect(state.schema()?.versionType).toBe(ChecklistVersionType.Minimal);
      expect(catalog.current()?.versionType).toBe(ChecklistVersionType.Minimal);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Enjoy,
      );
    };

    const completeDraft = (): ChecklistDraft => ({
      schemaVersion: '2.0',
      exportedAt: '2026-12-22T12:00:00.000Z',
      language: 'pt-BR',
      versionType: ChecklistVersionType.Complete,
      answers: {
        [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Favorite },
        [EDITION_COMPLETE_ONLY_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Curious },
      },
    });

    // Cenário: usuário logado sobe da Mínima para a Completa e o servidor aceita o PUT.
    // Objetivo: confirma, envia versionType 1 com expectedVersion, mantém as respostas, aplica só o pré-preenchimento novo e avisa a contagem.
    it('should upgrade Minimal to Complete with PUT versionType 1 and expectedVersion', async () => {
      // Arrange
      answerRope();
      TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(3);

      // Act
      const promise = service.upgradeVersion(ChecklistVersionType.Complete);
      await settle();
      const req = httpMock.expectOne(CURRENT_URL);
      req.flush(upgradedDto());
      const result = await promise;

      // Assert
      expect(req.request.method).toBe('PUT');
      expect(req.request.body.versionType).toBe(ChecklistVersionType.Complete);
      expect(req.request.body.expectedVersion).toBe(3);
      expect(result).toBe('upgraded');
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
      expect(state.schema()?.versionType).toBe(ChecklistVersionType.Complete);
      expect(catalog.current()?.versionType).toBe(ChecklistVersionType.Complete);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Enjoy,
      );
      expect(state.answers()[EDITION_COMPLETE_ONLY_ITEM_ID].reviewStatus).toBe(
        ChecklistReviewStatusType.Prefilled,
      );
      expect(confirmSpy).toHaveBeenCalledTimes(1);
      expect(successSpy).toHaveBeenCalledTimes(1);
    });

    // Cenário: upgradeVersion chamado a partir da Completa ou para a Mínima (0).
    // Objetivo: qualquer origem diferente da Mínima é recusada, sem diálogo nem HTTP (regra do 0).
    it('should refuse the upgrade from Complete and to Minimal', async () => {
      // Arrange
      state.setVersionType(ChecklistVersionType.Complete);

      // Act
      const fromComplete = await service.upgradeVersion(ChecklistVersionType.Complete);
      state.setVersionType(ChecklistVersionType.Minimal);
      const toMinimal = await service.upgradeVersion(ChecklistVersionType.Minimal);

      // Assert
      expect(fromComplete).toBe('refused');
      expect(toMinimal).toBe('refused');
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledTimes(2);
    });

    // Cenário: usuário cancela a confirmação "não poderá voltar".
    // Objetivo: nada muda e nenhum PUT é feito.
    it('should keep everything when the upgrade is cancelled', async () => {
      // Arrange
      answerRope();
      confirmSpy.mockReturnValue(of(false));

      // Act
      const result = await service.upgradeVersion(ChecklistVersionType.Complete);

      // Assert
      expect(result).toBe('cancelled');
      expectStillMinimal();
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: o PUT da subida falha com 409, 400 ou erro de rede.
    // Objetivo: schema, versionType e catálogo ativo voltam para a Mínima e as respostas ficam intactas.
    it.each([
      ['409', 409],
      ['400', 400],
      ['network', 0],
    ])('should revert to Minimal when the PUT fails (%s)', async (_label, status) => {
      // Arrange
      answerRope();

      // Act
      const promise = service.upgradeVersion(ChecklistVersionType.Complete);
      await settle();
      const req = httpMock.expectOne(CURRENT_URL);
      if (status === 0) {
        req.error(new ProgressEvent('error'));
      } else {
        req.flush({}, { status, statusText: 'Error' });
      }
      const result = await promise;

      // Assert
      expect(result).toBe('failed');
      expectStillMinimal();
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(successSpy).not.toHaveBeenCalled();
    });

    // Cenário: visitante sem login sobe para a Completa.
    // Objetivo: grava no autosave local (sem HTTP) e, se o salvamento local falhar, reverte para a Mínima.
    it('should save the upgrade locally for guests and revert when the local save fails', async () => {
      // Arrange
      isAuthenticated = false;
      answerRope();
      const saveSpy = jest
        .spyOn(TestBed.inject(ChecklistLocalAutosaveService), 'save')
        .mockResolvedValueOnce({ saved: true, savedAt: '2026-12-22T12:00:00.000Z' });

      // Act
      const upgraded = await service.upgradeVersion(ChecklistVersionType.Complete);
      const afterUpgrade = state.versionType();
      state.setVersionType(ChecklistVersionType.Minimal);
      catalog.activate(ChecklistVersionType.Minimal);
      saveSpy.mockResolvedValueOnce({ saved: false, savedAt: null });
      const failed = await service.upgradeVersion(ChecklistVersionType.Complete);

      // Assert
      expect(upgraded).toBe('upgraded');
      expect(afterUpgrade).toBe(ChecklistVersionType.Complete);
      expect(failed).toBe('failed');
      expectStillMinimal();
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: logado inicia um novo checklist da Completa; o servidor devolve a Completa pré-preenchida.
    // Objetivo: POST com versionType 1, edição ativada e prefill aplicado sobre o state vazio.
    it('should start a new Complete checklist and apply the prefill', async () => {
      // Arrange
      const promise = service.startNew(ChecklistVersionType.Complete);
      await settle();

      // Act
      const req = httpMock.expectOne(COLLECTION_URL);
      req.flush(upgradedDto());

      // Assert
      expect(await promise).toBe(true);
      expect(req.request.body.versionType).toBe(ChecklistVersionType.Complete);
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
      expect(catalog.current()?.versionType).toBe(ChecklistVersionType.Complete);
      expect(state.answers()[EDITION_COMPLETE_ONLY_ITEM_ID].reviewStatus).toBe(
        ChecklistReviewStatusType.Prefilled,
      );
    });

    // Cenário: startNew com a Mínima (0) explícita (regra do 0), logado, e depois visitante para a Completa.
    // Objetivo: o POST leva versionType 0 explícito (não omitido) e visitante não chama a API.
    it('should send versionType 0 explicitly and skip HTTP for guests', async () => {
      // Arrange
      const promise = service.startNew(ChecklistVersionType.Minimal);

      // Act
      const req = httpMock.expectOne(COLLECTION_URL);
      req.flush(createdDto('{}'));
      await promise;
      isAuthenticated = false;
      const guest = await service.startNew(ChecklistVersionType.Complete);

      // Assert
      expect(req.request.body.versionType).toBe(0);
      expect(guest).toBe(true);
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
      httpMock.expectNone(COLLECTION_URL);
    });

    // Cenário: novo checklist pedido com respostas preenchidas e, depois, sem respostas.
    // Objetivo: com respostas abre a confirmação de perda (cancelar não muda nada); sem respostas inicia sem diálogo.
    it('should confirm the loss of answers before starting a new checklist', async () => {
      // Arrange
      isAuthenticated = false;
      answerRope();
      confirmSpy.mockReturnValueOnce(of(false));

      // Act
      const cancelled = await service.startNewWithConfirmation(ChecklistVersionType.Complete);
      const answersAfterCancel = Object.keys(state.answers());
      confirmSpy.mockReturnValueOnce(of(true));
      const started = await service.startNewWithConfirmation(ChecklistVersionType.Complete);
      const confirmCalls = confirmSpy.mock.calls.length;
      const withoutAnswers = await service.startNewWithConfirmation(ChecklistVersionType.Complete);

      // Assert
      expect(cancelled).toBe('cancelled');
      expect(answersAfterCancel).toEqual([EDITION_SHARED_ITEM_ID]);
      expect(started).toBe('started');
      expect(withoutAnswers).toBe('started');
      expect(confirmSpy.mock.calls).toHaveLength(confirmCalls);
      expect(confirmSpy.mock.calls[0][0]).toMatchObject({ danger: true });
    });

    // Cenário: importa um JSON da Completa sobre um checklist Mínimo.
    // Objetivo: passa pela confirmação de subida; confirmar importa e cancelar não muda nada.
    it('should confirm before importing a Complete draft over a Minimal checklist', async () => {
      // Arrange
      isAuthenticated = false;
      const saveSpy = jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);
      answerRope();
      confirmSpy.mockReturnValueOnce(of(false));

      // Act
      const cancelled = await service.importDraft(completeDraft());
      const afterCancel = state.versionType();
      const answersAfterCancel = state.answers()[EDITION_SHARED_ITEM_ID].primaryScale;
      const imported = await service.importDraft(completeDraft());

      // Assert
      expect(cancelled).toBe('cancelled');
      expect(saveSpy).toHaveBeenCalledTimes(1);
      expect(confirmSpy.mock.calls[0][0].message).toContain('checklistImportUpgradeConfirmMessage');
      expect(afterCancel).toBe(ChecklistVersionType.Minimal);
      expect(answersAfterCancel).toBe(ChecklistScaleLevelType.Enjoy);
      expect(imported).toBe('imported');
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
      expect(state.answers()[EDITION_COMPLETE_ONLY_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Curious,
      );
    });

    // Cenário: importa um JSON da Mínima (versionType 0) sobre um checklist Completo.
    // Objetivo: recusado antes de qualquer PUT, com aviso i18n, sem diálogo e sem alterar o checklist.
    it('should refuse a Minimal draft over a Complete checklist', async () => {
      // Arrange
      state.setVersionType(ChecklistVersionType.Complete);
      state.setItemAnswer(EDITION_SHARED_ITEM_ID, { primaryScale: ChecklistScaleLevelType.Enjoy });
      const minimalDraft: ChecklistDraft = {
        ...completeDraft(),
        versionType: ChecklistVersionType.Minimal,
        answers: {},
      };

      // Act
      const result = await service.importDraft(minimalDraft);

      // Assert
      expect(result).toBe('refused');
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Enjoy,
      );
      httpMock.expectNone(CURRENT_URL);
    });

    /** Responde o GET do current já na Completa (o servidor gravou a subida), com as respostas informadas. */
    const flushRemoteComplete = (answers: Record<string, unknown>): void => {
      httpMock.expectOne(CURRENT_URL).flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 9,
          schemaVersion: '2.0',
          versionType: ChecklistVersionType.Complete,
          language: 'pt-BR',
          answersJson: JSON.stringify({ formatVersion: 3, answers }),
          clientUpdatedAtUtc: '2026-12-22T12:00:00.000Z',
          version: 4,
          createdAt: '2026-12-22T12:00:00.000Z',
          updatedAt: '2026-12-22T12:00:00.000Z',
        },
      });
    };

    // Cenário: um autosave está em voo (PUT versionType 0, expectedVersion 3) quando o usuário confirma a subida.
    // Objetivo: a subida espera o autosave terminar e só então envia o PUT com a expectedVersion nova (4), sem 409.
    it('should wait for an in-flight autosave before sending the upgrade PUT', async () => {
      // Arrange
      answerRope();
      TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(3);
      const savePromise = autosave.saveNow();
      await settle();
      const autosavePut = httpMock.expectOne(CURRENT_URL);
      const upgradePromise = service.upgradeVersion(ChecklistVersionType.Complete);
      await settle();

      // Act
      httpMock.expectNone(CURRENT_URL); // nenhum segundo PUT enquanto o autosave está em voo
      const stateDuringAutosave = state.versionType();
      autosavePut.flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          ...(upgradedDto()['data'] as Record<string, unknown>),
          versionType: ChecklistVersionType.Minimal,
          version: 4,
        },
      });
      await savePromise;
      await settle();
      const upgradePut = httpMock.expectOne(CURRENT_URL);
      upgradePut.flush(upgradedDto());

      // Assert
      expect(autosavePut.request.body.versionType).toBe(ChecklistVersionType.Minimal);
      expect(autosavePut.request.body.expectedVersion).toBe(3);
      expect(stateDuringAutosave).toBe(ChecklistVersionType.Minimal);
      expect(upgradePut.request.body.versionType).toBe(ChecklistVersionType.Complete);
      expect(upgradePut.request.body.expectedVersion).toBe(4);
      expect(await upgradePromise).toBe('upgraded');
    });

    // Cenário: o PUT da subida está em voo e um autosave é disparado (saveNow) no meio.
    // Objetivo: o autosave é recusado pela trava (sem segundo PUT) e a subida conclui normalmente.
    it('should block a concurrent autosave while the upgrade PUT is in flight', async () => {
      // Arrange
      answerRope();
      TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(3);
      const upgradePromise = service.upgradeVersion(ChecklistVersionType.Complete);
      await settle();
      const upgradePut = httpMock.expectOne(CURRENT_URL);

      // Act
      const concurrent = await autosave.saveNow();
      const savingDuringUpgrade = autosave.isSaving();
      httpMock.expectNone(CURRENT_URL);
      upgradePut.flush(upgradedDto());
      const result = await upgradePromise;

      // Assert
      expect(concurrent).toBe(false);
      expect(savingDuringUpgrade).toBe(true);
      expect(result).toBe('upgraded');
      expect(autosave.isSaving()).toBe(false);
    });

    /** A rede cai na resposta da subida: o servidor já está na Completa e o app voltou à Mínima. */
    const loseUpgradeResponse = async (): Promise<ChecklistCloudAutosaveService> => {
      answerRope();
      const cloud = TestBed.inject(ChecklistCloudAutosaveService);
      cloud['remoteVersionSignal'].set(3);
      const upgradePromise = service.upgradeVersion(ChecklistVersionType.Complete);
      await settle();
      httpMock.expectOne(CURRENT_URL).error(new ProgressEvent('error'));
      expect(await upgradePromise).toBe('failed');
      expect(state.versionType()).toBe(ChecklistVersionType.Minimal);
      return cloud;
    };

    const ropeRemote = (scale: ChecklistScaleLevelType): Record<string, unknown> => ({
      [ROPE_UID]: {
        questionUid: ROPE_UID,
        legacyId: EDITION_SHARED_ITEM_ID,
        primaryScale: scale,
      },
    });

    // Cenário: a rede cai na resposta da subida e, no restore seguinte, local e servidor têm as mesmas respostas.
    // Objetivo: o app adota a Completa do servidor e o autosave seguinte leva versionType 1 e expectedVersion 4 (nunca o 0).
    it('should adopt the server Complete edition when the answers are equal after a lost upgrade response', async () => {
      // Arrange
      const cloud = await loseUpgradeResponse();

      // Act
      const restorePromise = cloud.restore({ force: true });
      await settle();
      flushRemoteComplete(ropeRemote(ChecklistScaleLevelType.Enjoy));
      await restorePromise;
      const savePromise = autosave.saveNow();
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush(upgradedDto());
      await savePromise;

      // Assert
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
      expect(put.request.body.versionType).toBe(ChecklistVersionType.Complete);
      expect(put.request.body.expectedVersion).toBe(4);
    });

    // Cenário: a rede cai na resposta da subida e, no restore, o conteúdo diverge e o usuário mantém o rascunho local.
    // Objetivo: o envio do rascunho local já sai como Completa (versionType 1) com a expectedVersion do servidor.
    it('should upload the kept local draft as Complete after a lost upgrade response', async () => {
      // Arrange
      const cloud = await loseUpgradeResponse();
      confirmSpy.mockReturnValue(of(false)); // conflito: manter o rascunho local

      // Act
      const restorePromise = cloud.restore({ force: true });
      await settle();
      flushRemoteComplete(ropeRemote(ChecklistScaleLevelType.HardLimit));
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush(upgradedDto());
      await restorePromise;

      // Assert
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
      expect(put.request.body.versionType).toBe(ChecklistVersionType.Complete);
      expect(put.request.body.expectedVersion).toBe(4);
    });

    // Cenário: logado importa um JSON da Completa sobre a Mínima e confirma; o servidor pré-preenche as perguntas novas.
    // Objetivo: usa o salvamento da subida (PUT versionType 1), aplica o prefill no cliente e não chama o autosave comum.
    it('should save a Complete import over Minimal through the upgrade path and merge the prefill', async () => {
      // Arrange
      answerRope();
      TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(3);
      const saveSpy = jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);
      const draft: ChecklistDraft = {
        ...completeDraft(),
        answers: { [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Favorite } },
      };

      // Act
      const promise = service.importDraft(draft);
      await settle();
      const put = httpMock.expectOne(CURRENT_URL);
      put.flush(upgradedDto());
      const result = await promise;

      // Assert
      expect(result).toBe('imported');
      expect(put.request.body.versionType).toBe(ChecklistVersionType.Complete);
      expect(put.request.body.expectedVersion).toBe(3);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Favorite,
      );
      expect(state.answers()[EDITION_COMPLETE_ONLY_ITEM_ID].reviewStatus).toBe(
        ChecklistReviewStatusType.Prefilled,
      );
      expect(saveSpy).not.toHaveBeenCalled();
    });

    // Cenário: o app está na Completa e o servidor devolve a Mínima no restore, com as mesmas respostas.
    // Objetivo: a edição nunca desce; o state continua na Completa.
    it('should never lower the edition when the remote checklist is Minimal', async () => {
      // Arrange
      answerRope();
      state.setVersionType(ChecklistVersionType.Complete);
      const cloud = TestBed.inject(ChecklistCloudAutosaveService);

      // Act
      const restorePromise = cloud.restore({ force: true });
      await settle();
      httpMock.expectOne(CURRENT_URL).flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 9,
          schemaVersion: '2.0',
          versionType: ChecklistVersionType.Minimal,
          language: 'pt-BR',
          answersJson: JSON.stringify({
            formatVersion: 3,
            answers: ropeRemote(ChecklistScaleLevelType.Enjoy),
          }),
          clientUpdatedAtUtc: '2026-12-22T12:00:00.000Z',
          version: 2,
          createdAt: '2026-12-22T12:00:00.000Z',
          updatedAt: '2026-12-22T12:00:00.000Z',
        },
      });
      await restorePromise;

      // Assert
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
    });

    // Cenário: JSON com edição desconhecida (99) ou sem catálogo no app.
    // Objetivo: recusado com aviso, sem diálogo, sem importar e sem salvar.
    it.each([[99], [ChecklistVersionType.UserCustom]])(
      'should refuse a draft with an unsupported edition (%s)',
      async (versionType) => {
        // Arrange
        answerRope();
        const saveSpy = jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);
        const draft = { ...completeDraft(), versionType } as ChecklistDraft;

        // Act
        const result = await service.importDraft(draft);

        // Assert
        expect(result).toBe('refused');
        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(saveSpy).not.toHaveBeenCalled();
        expectStillMinimal();
      },
    );
  });
});
