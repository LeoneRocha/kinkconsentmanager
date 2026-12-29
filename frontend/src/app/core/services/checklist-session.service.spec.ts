import { TelemetryService } from './telemetry.service';
import {
  ChecklistItemOriginType,
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';
import { of, Subject } from 'rxjs';
import { ChecklistDraft } from '../models';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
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
import { markAccountConsulted } from '../testing/account-consulted';
import { API_BASE_URL } from './base-data.service';
import { ChecklistAutosaveService, DEFAULT_ONLINE_DEBOUNCE_MS } from './checklist-autosave.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistCloudAutosaveService } from './checklist-cloud-autosave.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';
import { ChecklistLocalAutosaveService } from './checklist-local-autosave.service';
import { ChecklistSessionService, IMPORT_SAVE_WAIT_MS } from './checklist-session.service';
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

import { ACCOUNT_WAIT_MS } from './checklist-cloud-autosave.service';

describe('ChecklistSessionService', () => {
  let service: ChecklistSessionService;
  let state: ChecklistStateService;
  let httpMock: HttpTestingController;
  let isAuthenticated: boolean;
  let sessionVersion: number;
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
    sessionVersion = 1;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => isAuthenticated,
            user: () => null,
            onSessionUser: jest.fn(),
            onSessionRestored: jest.fn(),
            onSupersededLogout: jest.fn(),
            get sessionVersion(): number {
              return sessionVersion;
            },
          },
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
    markAccountConsulted();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    autosave.stop();
    jest.useRealTimers();
    // O efeito do perfil busca o perfil quando logado; não é o objeto destes testes.
    httpMock.match((req) => req.url.endsWith('/api/v1/profile'));
    httpMock.verify();
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: exclusão de conta com dados dela, de outra conta e do visitante no navegador.
  // Objetivo: apagar só o escopo da conta excluída.
  it('should purge the browser data of the deleted account only', () => {
    // Arrange
    localStorage.setItem('kcm_theme_v1_user_1', '"dark"');
    localStorage.setItem('kcm_theme_v1_user_11', '"dark"');
    localStorage.setItem('kcm_theme_v1_anonymous', '"dark"');

    // Act
    service.purgeAccountStorage(1);

    // Assert
    expect(localStorage.getItem('kcm_theme_v1_user_1')).toBeNull();
    expect(localStorage.getItem('kcm_theme_v1_user_11')).toBe('"dark"');
    expect(localStorage.getItem('kcm_theme_v1_anonymous')).toBe('"dark"');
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

  // Cenário: a sessão termina com o POST de "Iniciar novo" em voo.
  // Objetivo: o que está na tela agora não é apagado nem recebe o pré-preenchimento da sessão encerrada.
  it('should not apply a start new response of an ended session', async () => {
    state.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    const promise = service.startNew(ChecklistVersionType.Minimal);
    const request = httpMock.expectOne(COLLECTION_URL);

    sessionVersion += 1;
    request.flush(createdDto(PREFILLED_V3));

    expect(await promise).toBe(false);
    expect(state.answers()['item_rope'].primaryScale).toBe(ChecklistScaleLevelType.Favorite);
  });

  // Cenário: a sessão muda com o diálogo de confirmação de "Iniciar novo" aberto.
  // Objetivo: a confirmação não vale para a sessão seguinte; nenhum POST é enviado.
  it('should cancel start new confirmed after the session changed', async () => {
    state.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Favorite });
    const choice = new Subject<boolean>();
    confirmSpy.mockReturnValue(choice);
    const promise = service.startNewWithConfirmation(ChecklistVersionType.Minimal);

    sessionVersion += 1;
    choice.next(true);
    choice.complete();

    expect(await promise).toBe('cancelled');
    httpMock.expectNone(COLLECTION_URL);
    expect(state.answers()['item_rope'].primaryScale).toBe(ChecklistScaleLevelType.Favorite);
  });

  // Cenário: a sessão de A expira e, como visitante, a pessoa inicia novo.
  // Objetivo: o preenchimento novo não fica marcado como de A, senão seria descartado quando outra conta entrasse.
  it('should forget the owner when a guest starts new', async () => {
    isAuthenticated = false;
    state.ownerAccountId = 2;

    await service.startNew(ChecklistVersionType.Minimal);

    expect(state.ownerAccountId).toBeNull();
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

    // Cenário: a consulta da conta falhou e a pessoa pede a subida para a Completa.
    // Objetivo: nenhum PUT sem versão esperada; recusa com erro e continua na Mínima.
    it('should not upload the upgrade over an account that could not be loaded', async () => {
      // Arrange
      answerRope();
      TestBed.inject(ChecklistCloudAutosaveService)['hasRestoreFailedSignal'].set(true);

      // Act
      const result = await service.upgradeVersion(ChecklistVersionType.Complete);

      // Assert
      expect(result).toBe('failed');
      expect(autosave.syncError()).toBe(true);
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expectStillMinimal();
      httpMock.expectNone(CURRENT_URL);
    });

    /** Ativa a Simplificada (4) com o catálogo projetado. */
    const openSimplified = async (): Promise<void> => {
      await catalog.ensureEditionActive(ChecklistVersionType.Simplified);
      state.initializeSchema(catalog.current()!);
      state.setVersionType(ChecklistVersionType.Simplified);
    };

    const expectStillSimplified = (): void => {
      expect(state.versionType()).toBe(ChecklistVersionType.Simplified);
      expect(state.schema()?.versionType).toBe(ChecklistVersionType.Simplified);
      expect(catalog.current()?.versionType).toBe(ChecklistVersionType.Simplified);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Enjoy,
      );
    };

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

    // Cenário: Simplificada (4) com respostas sobe para a Completa.
    // Objetivo: a subida 4→1 é aceita, o PUT leva versionType 1 e as respostas ficam.
    it('should upgrade Simplified to Complete and keep the answers', async () => {
      // Arrange
      isAuthenticated = false;
      await openSimplified();
      answerRope();
      const saveSpy = jest
        .spyOn(TestBed.inject(ChecklistLocalAutosaveService), 'save')
        .mockResolvedValue({ saved: true, savedAt: '2026-12-22T12:00:00.000Z' });

      // Act
      const result = await service.upgradeVersion(ChecklistVersionType.Complete);

      // Assert
      expect(result).toBe('upgraded');
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Enjoy,
      );
      expect(saveSpy).toHaveBeenCalled();
      expect(confirmSpy.mock.calls[0][0].message).toContain('checklistUpgradeConfirmMessage');
    });

    // Cenário: a subida 4→1 falha ao salvar.
    // Objetivo: volta à Simplificada com as respostas intactas.
    it('should revert to Simplified with the answers when the 4 to 1 save fails', async () => {
      // Arrange
      isAuthenticated = false;
      await openSimplified();
      answerRope();
      jest
        .spyOn(TestBed.inject(ChecklistLocalAutosaveService), 'save')
        .mockResolvedValue({ saved: false, savedAt: null });

      // Act
      const result = await service.upgradeVersion(ChecklistVersionType.Complete);

      // Assert
      expect(result).toBe('failed');
      expectStillSimplified();
    });

    // Cenário: a pessoa cancela a confirmação da subida 4→1.
    // Objetivo: nada muda.
    it('should keep the Simplified edition when the 4 to 1 upgrade is cancelled', async () => {
      // Arrange
      await openSimplified();
      answerRope();
      confirmSpy.mockReturnValue(of(false));

      // Act
      const result = await service.upgradeVersion(ChecklistVersionType.Complete);

      // Assert
      expect(result).toBe('cancelled');
      expectStillSimplified();
      httpMock.expectNone(CURRENT_URL);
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

    describe('import without user answers', () => {
      const minimalDraft = (): ChecklistDraft => ({
        ...completeDraft(),
        versionType: ChecklistVersionType.Minimal,
        answers: {
          [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Favorite },
        },
      });

      /** Só o pré-preenchimento do perfil: não é conteúdo da pessoa. */
      const prefillRope = (): void =>
        state.applyPrefill({
          [EDITION_SHARED_ITEM_ID]: {
            primaryScale: ChecklistScaleLevelType.Enjoy,
            reviewStatus: ChecklistReviewStatusType.Prefilled,
          },
        });

      const openCompleteWithPrefill = async (): Promise<void> => {
        await catalog.ensureEditionActive(ChecklistVersionType.Complete);
        state.setVersionType(ChecklistVersionType.Complete);
        state.initializeSchema(catalog.current()!);
        prefillRope();
      };

      const flushAccount = (answersJson: string): void =>
        httpMock.expectOne(CURRENT_URL).flush(createdDto(answersJson));

      /** Importa logado até o PUT do arquivo ficar retido; o `clearLocalOnly` é o real. */
      const importUntilPut = async (): Promise<{
        readonly promise: Promise<string>;
        readonly put: TestRequest;
      }> => {
        await openCompleteWithPrefill();
        jest.mocked(autosave.clearLocalOnly).mockRestore();
        const promise = service.importDraft(minimalDraft());
        await settle();
        flushAccount('{"formatVersion":3,"answers":{}}');
        await settle();
        httpMock.expectOne(COLLECTION_URL).flush(createdDto(PREFILLED_V3));
        await settle();
        return { promise, put: httpMock.expectOne(CURRENT_URL) };
      };

      const expectFileAnswers = (): void => {
        expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
          ChecklistScaleLevelType.Favorite,
        );
        expect(confirmSpy).not.toHaveBeenCalled();
      };

      // Cenário: o PUT do arquivo demora e a tela de preenchimento inicia o autosave.
      // Objetivo: a importação só termina depois do PUT e nenhuma consulta abre um conflito falso.
      it('should not query the account again while the imported file is being sent', async () => {
        // Arrange
        const { promise, put } = await importUntilPut();
        let settled = false;
        void promise.then(() => (settled = true));

        // Act
        autosave.start();
        await settle();

        // Assert
        httpMock.expectNone(CURRENT_URL);
        expect(settled).toBe(false);
        put.flush(createdDto(put.request.body.answersJson as string));
        expect(await promise).toBe('imported');
        expectFileAnswers();
        expect(autosave.hasUnsavedChanges()).toBe(false);
      });

      // Cenário: o PUT do arquivo falha e a tela de preenchimento inicia o autosave.
      // Objetivo: as respostas ficam em memória, o erro aparece, a pendência continua e é reenviada.
      it('should keep the file answers pending and resend them when the import save fails', async () => {
        // Arrange
        jest.useFakeTimers();
        const { promise, put } = await importUntilPut();
        put.flush({}, { status: 500, statusText: 'Server Error' });
        expect(await promise).toBe('imported');

        // Act
        autosave.start();
        await settle();
        TestBed.tick();
        const pendingAfterStart = autosave.hasUnsavedChanges();
        await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);
        const retry = httpMock.expectOne(CURRENT_URL);
        const errorBeforeRetry = autosave.syncError();
        retry.flush(createdDto(retry.request.body.answersJson as string));
        await settle();

        // Assert
        expect(pendingAfterStart).toBe(true);
        expect(errorBeforeRetry).toBe(true);
        expect(retry.request.method).toBe('PUT');
        expect(retry.request.body.expectedVersion).toBe(1);
        expectFileAnswers();
        expect(autosave.hasUnsavedChanges()).toBe(false);
      });

      /**
       * Importa a Completa sobre a Mínima só com pré-preenchimento, logado, e deixa o PUT passar do limite de espera,
       * já com o autosave ligado, como na tela de preenchimento.
       */
      const importCompleteUntilLimit = async (): Promise<TestRequest> => {
        jest.useFakeTimers();
        prefillRope();
        TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(3);
        const promise = service.importDraft(completeDraft());
        await settle();
        const put = httpMock.expectOne(CURRENT_URL);
        await jest.advanceTimersByTimeAsync(IMPORT_SAVE_WAIT_MS);
        expect(await promise).toBe('imported');
        // `start` consultaria a conta; nesta altura ela já foi consultada.
        TestBed.inject(ChecklistCloudAutosaveService)['hasAttemptedRestoreSignal'].set(true);
        autosave.start();
        await settle();
        TestBed.tick();
        return put;
      };

      const editRope = async (): Promise<void> => {
        state.setItemAnswer(EDITION_SHARED_ITEM_ID, {
          primaryScale: ChecklistScaleLevelType.HardLimit,
        });
        TestBed.tick();
        await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);
      };

      const afterDebounce = async (): Promise<void> => {
        await settle();
        TestBed.tick();
        await jest.advanceTimersByTimeAsync(DEFAULT_ONLINE_DEBOUNCE_MS);
      };

      // Cenário: a pessoa edita enquanto o PUT da importação, já além do limite, continua em voo.
      // Objetivo: a edição não é dada como salva e é enviada sozinha depois.
      it('should resend an edit made while the upgrade import was still being sent', async () => {
        // Arrange
        const put = await importCompleteUntilLimit();
        await editRope();
        httpMock.expectNone(CURRENT_URL);

        // Act
        put.flush(upgradedDto());
        await settle();
        const pending = autosave.hasUnsavedChanges();
        await afterDebounce();
        const resend = httpMock.expectOne(CURRENT_URL);
        resend.flush(upgradedDto());
        await settle();

        // Assert
        expect(pending).toBe(true);
        const sent = JSON.parse(resend.request.body.answersJson).answers;
        expect(sent[ROPE_UID].primaryScale).toBe(ChecklistScaleLevelType.HardLimit);
        expect(sent[COMPLETE_ONLY_UID]).toBeDefined();
        expect(resend.request.body.expectedVersion).toBe(4);
        expect(autosave.hasUnsavedChanges()).toBe(false);
      });

      // Cenário: o PUT passa do limite e termina sem nenhuma edição no meio.
      // Objetivo: fica salvo, inclusive com o pré-preenchimento do servidor, sem PUT redundante.
      it('should not send a redundant PUT after a slow upgrade import', async () => {
        // Arrange
        const put = await importCompleteUntilLimit();

        // Act
        put.flush(upgradedDto());
        await afterDebounce();

        // Assert
        expect(autosave.hasUnsavedChanges()).toBe(false);
        httpMock.expectNone(CURRENT_URL);
      });

      // Cenário: o PUT da importação falha depois do limite, e a nova tentativa também.
      // Objetivo: as respostas continuam pendentes e o erro de sincronização aparece.
      it('should keep the import pending with a visible error when the slow save fails', async () => {
        // Arrange
        const put = await importCompleteUntilLimit();

        // Act
        put.flush({}, { status: 500, statusText: 'Server Error' });
        await settle();
        httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
        await settle();

        // Assert
        expect(autosave.hasUnsavedChanges()).toBe(true);
        expect(autosave.syncError()).toBe(true);
      });

      // Cenário: o PUT do arquivo nunca responde.
      // Objetivo: a importação libera a tela depois do limite, com o envio ainda em curso e sem um segundo PUT.
      it('should release the import after the wait limit when the save hangs', async () => {
        // Arrange
        jest.useFakeTimers();
        const { promise, put } = await importUntilPut();

        // Act
        await jest.advanceTimersByTimeAsync(IMPORT_SAVE_WAIT_MS);
        const result = await promise;

        // Assert
        expect(result).toBe('imported');
        expect(autosave.isSaving()).toBe(true);
        httpMock.expectNone(CURRENT_URL);
        put.flush(createdDto(put.request.body.answersJson as string));
        await settle();
      });

      // Cenário: outro aparelho respondeu depois da consulta desta aba, o conteúdo é ilegível ou a consulta falha.
      // Objetivo: nenhum POST, aviso de sincronização e nada muda.
      it.each([
        ['answers from another device', '{"item_rope":{"primaryScale":"enjoy"}}', 200],
        ['unreadable content', '{"item_rope":', 200],
        ['a failing lookup', '', 500],
      ])('should not replace the account record with %s', async (_label, answersJson, status) => {
        // Arrange
        await openCompleteWithPrefill();
        const saveSpy = jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);

        // Act
        const promise = service.importDraft(minimalDraft());
        await settle();
        const lookup = httpMock.expectOne(CURRENT_URL);
        if (status === 200) {
          lookup.flush(createdDto(answersJson));
        } else {
          lookup.flush({}, { status, statusText: 'Server Error' });
        }
        const result = await promise;

        // Assert
        expect(lookup.request.method).toBe('GET');
        expect(result).toBe('refused');
        expect(errorSpy.mock.calls[0][0]).toContain('checklistStartNewSyncError');
        expect(saveSpy).not.toHaveBeenCalled();
        httpMock.expectNone(COLLECTION_URL);
        expectUntouchedComplete();
      });

      const expectUntouchedComplete = (): void => {
        expect(state.versionType()).toBe(ChecklistVersionType.Complete);
        expect(state.answers()[EDITION_SHARED_ITEM_ID].reviewStatus).toBe(
          ChecklistReviewStatusType.Prefilled,
        );
      };

      // Cenário: arquivo da Completa sobre a Mínima só com o pré-preenchimento, logado.
      // Objetivo: importa sem confirmação, pelo mesmo caminho de salvamento da subida.
      it('should import a Complete draft without confirmation over a Minimal prefill', async () => {
        // Arrange
        prefillRope();
        TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(3);

        // Act
        const promise = service.importDraft(completeDraft());
        await settle();
        const put = httpMock.expectOne(CURRENT_URL);
        put.flush(upgradedDto());
        const result = await promise;

        // Assert
        expect(result).toBe('imported');
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(put.request.body.versionType).toBe(ChecklistVersionType.Complete);
        expect(put.request.body.expectedVersion).toBe(3);
        expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
          ChecklistScaleLevelType.Favorite,
        );
      });

      // Cenário: logado na Completa só com pré-preenchimento importa um arquivo da Mínima.
      // Objetivo: cria o preenchimento na Mínima, e a primeira gravação leva a edição, a versão nova e as respostas do
      // arquivo, sem o pré-preenchimento do perfil por cima.
      it('should start a new Minimal checklist and save the file answers when logged in', async () => {
        // Arrange
        await openCompleteWithPrefill();
        jest.mocked(autosave.clearLocalOnly).mockRestore();
        TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(7);

        // Act
        const promise = service.importDraft(minimalDraft());
        await settle();
        flushAccount('{"formatVersion":3,"answers":{}}');
        await settle();
        const post = httpMock.expectOne(COLLECTION_URL);
        post.flush(createdDto(PREFILLED_V3));
        await settle();
        const put = httpMock.expectOne(CURRENT_URL);
        put.flush(createdDto(put.request.body.answersJson as string));
        const result = await promise;

        // Assert
        expect(result).toBe('imported');
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(post.request.body.versionType).toBe(ChecklistVersionType.Minimal);
        expect(put.request.body.versionType).toBe(ChecklistVersionType.Minimal);
        expect(put.request.body.expectedVersion).toBe(1);
        expect(JSON.parse(put.request.body.answersJson).answers[ROPE_UID].primaryScale).toBe(
          ChecklistScaleLevelType.Favorite,
        );
        expect(state.versionType()).toBe(ChecklistVersionType.Minimal);
        expect(state.schema()?.versionType).toBe(ChecklistVersionType.Minimal);
      });

      // Cenário: visitante na Completa sem respostas importa um arquivo da Mínima.
      // Objetivo: troca para a Mínima sem HTTP nem diálogo e salva localmente.
      it('should start a new Minimal checklist and import the file for guests', async () => {
        // Arrange
        isAuthenticated = false;
        await openCompleteWithPrefill();
        const saveSpy = jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);

        // Act
        const result = await service.importDraft(minimalDraft());

        // Assert
        expect(result).toBe('imported');
        expect(state.versionType()).toBe(ChecklistVersionType.Minimal);
        expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
          ChecklistScaleLevelType.Favorite,
        );
        expect(saveSpy).toHaveBeenCalledTimes(1);
        httpMock.expectNone(COLLECTION_URL);
        httpMock.expectNone(CURRENT_URL);
      });

      // Cenário: o POST do novo preenchimento falha.
      // Objetivo: recusa com o aviso de falha ao iniciar novo e nada muda.
      it('should refuse the Minimal draft when the new checklist cannot be started', async () => {
        // Arrange
        await openCompleteWithPrefill();
        const saveSpy = jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);

        // Act
        const promise = service.importDraft(minimalDraft());
        await settle();
        flushAccount('{"formatVersion":3,"answers":{}}');
        await settle();
        httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });
        const result = await promise;

        // Assert
        expect(result).toBe('refused');
        expect(errorSpy.mock.calls[0][0]).toContain('modePickerStartNewError');
        expect(saveSpy).not.toHaveBeenCalled();
        expectUntouchedComplete();
      });

      // Cenário: sincronização em erro na hora de trocar para a Mínima.
      // Objetivo: não inicia novo (pode haver um checklist desconhecido no servidor) e avisa.
      it('should refuse the Minimal draft while the sync is failing', async () => {
        // Arrange
        await openCompleteWithPrefill();
        TestBed.inject(ChecklistCloudAutosaveService)['syncErrorSignal'].set(true);

        // Act
        const result = await service.importDraft(minimalDraft());

        // Assert
        expect(result).toBe('refused');
        expect(errorSpy.mock.calls[0][0]).toContain('checklistStartNewSyncError');
        httpMock.expectNone(COLLECTION_URL);
        expectUntouchedComplete();
      });
    });

    describe('start new against the account record', () => {
      const remoteDto = (answersJson: string, version: number): Record<string, unknown> => {
        const dto = createdDto(answersJson);
        return { ...dto, data: { ...(dto['data'] as Record<string, unknown>), version } };
      };
      const SEEN = '{"item_rope":{"primaryScale":"enjoy"}}';

      /** A tela já consultou a conta na versão informada. */
      const accountSeenAt = (version: number): void => {
        const cloud = TestBed.inject(ChecklistCloudAutosaveService);
        cloud['hasAttemptedRestoreSignal'].set(true);
        cloud['remoteVersionSignal'].set(version);
      };

      const answerLookup = async (answersJson: string, version: number): Promise<void> => {
        await settle();
        httpMock.expectOne(CURRENT_URL).flush(remoteDto(answersJson, version));
        await settle();
      };

      const finishStart = async (): Promise<void> => {
        httpMock.expectOne(COLLECTION_URL).flush(createdDto('{}'));
        await settle();
      };

      // Cenário: a pessoa confirma apagar o que vê e a conta continua na mesma versão.
      // Objetivo: segue sem nova pergunta.
      it('should start without asking again when the account did not change', async () => {
        // Arrange
        answerRope();
        accountSeenAt(3);

        // Act
        const promise = service.startNewWithConfirmation(ChecklistVersionType.Minimal);
        await answerLookup(SEEN, 3);
        await finishStart();

        // Assert
        expect(await promise).toBe('started');
        expect(confirmSpy).toHaveBeenCalledTimes(1);
      });

      // Cenário: outro aparelho respondeu depois; a pessoa recusa a segunda confirmação.
      // Objetivo: nada é apagado.
      it('should not replace answers from another device without a second confirmation', async () => {
        // Arrange
        answerRope();
        accountSeenAt(3);
        confirmSpy.mockReturnValueOnce(of(true)).mockReturnValueOnce(of(false));

        // Act
        const promise = service.startNewWithConfirmation(ChecklistVersionType.Minimal);
        await answerLookup(SEEN, 5);
        const result = await promise;

        // Assert
        expect(result).toBe('cancelled');
        expect(confirmSpy.mock.calls[1][0].message).toContain('checklistStartNewUnseenMessage');
        expect(Object.keys(state.answers())).toEqual([EDITION_SHARED_ITEM_ID]);
        httpMock.expectNone(COLLECTION_URL);
      });

      // Cenário: a conta tem conteúdo ilegível e a tela está vazia.
      // Objetivo: pergunta antes de apagar e, com o sim, recomeça (a pessoa não fica sem saída).
      it('should ask before replacing unreadable content and then start', async () => {
        // Arrange
        accountSeenAt(1);

        // Act
        const promise = service.startNewWithConfirmation(ChecklistVersionType.Minimal);
        await answerLookup('{"item_rope":', 1);
        httpMock.expectNone(COLLECTION_URL);
        await answerLookup('{"item_rope":', 1);
        await finishStart();

        // Assert
        expect(await promise).toBe('started');
        expect(confirmSpy).toHaveBeenCalledTimes(1);
      });

      // Cenário: a consulta à conta falha.
      // Objetivo: sem POST, devolve a recusa com aviso e nada muda.
      it('should not start when the account lookup fails', async () => {
        // Arrange
        answerRope();
        accountSeenAt(3);

        // Act
        const promise = service.startNewWithConfirmation(ChecklistVersionType.Minimal);
        await settle();
        httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
        const result = await promise;

        // Assert
        expect(result).toBe('unsynced');
        expect(Object.keys(state.answers())).toEqual([EDITION_SHARED_ITEM_ID]);
        httpMock.expectNone(COLLECTION_URL);
      });

      // Cenário: visitante inicia novo.
      // Objetivo: nenhuma chamada HTTP.
      it('should not look up any account for guests', async () => {
        // Arrange
        isAuthenticated = false;
        answerRope();

        // Act
        const result = await service.startNewWithConfirmation(ChecklistVersionType.Minimal);

        // Assert
        expect(result).toBe('started');
        httpMock.expectNone(CURRENT_URL);
        httpMock.expectNone(COLLECTION_URL);
      });
    });

    describe('start new while waiting for the account', () => {
      const remote = (version: number): Record<string, unknown> => {
        const dto = createdDto('{"item_rope":{"primaryScale":"enjoy"}}');
        return { ...dto, data: { ...(dto['data'] as Record<string, unknown>), version } };
      };
      const accountSeenAt = (version: number): void => {
        const cloud = TestBed.inject(ChecklistCloudAutosaveService);
        cloud['hasAttemptedRestoreSignal'].set(true);
        cloud['remoteVersionSignal'].set(version);
      };

      // Cenário: a consulta antes do POST não responde.
      // Objetivo: vale como falha depois do limite, sem POST e com a trava liberada.
      it('should give up when the account lookup never answers', async () => {
        // Arrange
        answerRope();
        accountSeenAt(3);
        jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });

        // Act
        const promise = service.startNewWithConfirmation(ChecklistVersionType.Minimal);
        await settle();
        const request = httpMock.expectOne(CURRENT_URL);
        await jest.advanceTimersByTimeAsync(ACCOUNT_WAIT_MS);
        const result = await promise;

        // Assert
        expect(result).toBe('unsynced');
        expect(request.cancelled).toBe(true);
        expect(autosave.isSaving()).toBe(false);
        httpMock.expectNone(COLLECTION_URL);
      });

      // Cenário: o envio desta própria aba termina entre a confirmação e a consulta.
      // Objetivo: a versão nova não é tratada como mudança de outro aparelho.
      it('should not ask again after a save from this tab', async () => {
        // Arrange
        answerRope();
        accountSeenAt(3);
        const saving = autosave.saveNow();
        await settle();
        const put = httpMock.expectOne(CURRENT_URL);

        // Act
        const promise = service.startNewWithConfirmation(ChecklistVersionType.Minimal);
        await settle();
        put.flush(remote(4));
        await saving;
        await settle();
        httpMock.expectOne(CURRENT_URL).flush(remote(4));
        await settle();
        httpMock.expectOne(COLLECTION_URL).flush(createdDto('{}'));

        // Assert
        expect(await promise).toBe('started');
        expect(confirmSpy).toHaveBeenCalledTimes(1);
      });
    });

    describe('import discarded in a conflict', () => {
      // Cenário: o PUT do importado recebe 409 e a pessoa mantém as respostas da conta.
      // Objetivo: o resultado é "descartado", com aviso de que o arquivo não foi aplicado.
      it('should report the file as discarded when the account answers are kept', async () => {
        // Arrange
        const infoSpy = jest.spyOn(feedback, 'info').mockReturnValue();
        TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(3);
        const draft: ChecklistDraft = { ...completeDraft(), versionType: 0 };
        const account = createdDto('{"item_rope":{"primaryScale":"hard_limit"}}');

        // Act
        const promise = service.importDraft(draft);
        await settle();
        httpMock.expectOne(CURRENT_URL).flush({}, { status: 409, statusText: 'Conflict' });
        await settle();
        httpMock.expectOne(CURRENT_URL).flush(account);
        await settle();
        httpMock.expectOne(CURRENT_URL).flush(account);
        const result = await promise;

        // Assert
        expect(result).toBe('discarded');
        expect(infoSpy.mock.calls[0][0]).toContain('importKeptAccount');
      });
    });

    describe('import kept account after the wait limit', () => {
      const account = createdDto('{"item_rope":{"primaryScale":"hard_limit"}}');

      /** Importa sobre a conta em outra versão: o PUT recebe 409 e a comparação lê respostas diferentes. */
      const importUntilDialog = async (): Promise<{
        readonly promise: Promise<string>;
        readonly info: jest.SpyInstance;
      }> => {
        const info = jest.spyOn(feedback, 'info').mockReturnValue();
        TestBed.inject(ChecklistCloudAutosaveService)['remoteVersionSignal'].set(3);
        const promise = service.importDraft({ ...completeDraft(), versionType: 0 });
        await settle();
        httpMock.expectOne(CURRENT_URL).flush({}, { status: 409, statusText: 'Conflict' });
        await settle();
        httpMock.expectOne(CURRENT_URL).flush(account);
        await settle();
        return { promise, info };
      };

      // Cenário: a pessoa responde o conflito depois do limite de espera da importação.
      // Objetivo: o aviso de arquivo não aplicado ainda é mostrado.
      it('should still warn when the conflict is answered after the limit', async () => {
        // Arrange
        const choice = new Subject<boolean>();
        confirmSpy.mockReturnValue(choice);
        jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
        const { promise, info } = await importUntilDialog();

        // Act
        await jest.advanceTimersByTimeAsync(IMPORT_SAVE_WAIT_MS);
        const result = await promise;
        choice.next(true);
        choice.complete();
        await settle();
        httpMock.expectOne(CURRENT_URL).flush(account);
        await settle();

        // Assert
        expect(result).toBe('imported');
        expect(info.mock.calls[0][0]).toContain('importKeptAccount');
      });

      // Cenário: a pessoa escolhe a conta, mas a recarga falha.
      // Objetivo: não afirma que as respostas da conta foram mantidas na tela.
      it('should not report a discarded file when the reload fails', async () => {
        // Arrange
        const { promise, info } = await importUntilDialog();

        // Act
        httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
        const result = await promise;

        // Assert
        expect(result).toBe('imported');
        expect(autosave.syncError()).toBe(true);
        expect(info).not.toHaveBeenCalled();
      });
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

    const simplifiedDraft = (): ChecklistDraft => ({
      ...completeDraft(),
      versionType: ChecklistVersionType.Simplified,
      answers: {
        [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Enjoy },
      },
    });

    // Cenário: arquivo da mesma edição Simplificada.
    // Objetivo: importa como hoje, sem diálogo de troca.
    it('should import a draft of the same Simplified edition', async () => {
      // Arrange
      isAuthenticated = false;
      await openSimplified();
      answerRope();
      jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);

      // Act
      const result = await service.importDraft(simplifiedDraft());

      // Assert
      expect(result).toBe('imported');
      expect(state.versionType()).toBe(ChecklistVersionType.Simplified);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Enjoy,
      );
      expect(confirmSpy).not.toHaveBeenCalled();
    });

    // Cenário: arquivo da Simplificada com um nível que ela não tem (5).
    // Objetivo: o nível é recusado na importação (RN-03).
    it('should refuse level 5 from a Simplified draft', async () => {
      // Arrange
      isAuthenticated = false;
      await openSimplified();
      jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);

      // Act
      await service.importDraft({
        ...simplifiedDraft(),
        answers: {
          [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Favorite },
        },
      });

      // Assert
      expect(state.answers()[EDITION_SHARED_ITEM_ID]).toBeUndefined();
    });

    // Cenário: JSON da Completa sobre a Simplificada com respostas.
    // Objetivo: pede confirmação, migra e cancelar não muda nada.
    it('should confirm before importing a Complete draft over Simplified', async () => {
      // Arrange
      isAuthenticated = false;
      await openSimplified();
      answerRope();
      jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);
      confirmSpy.mockReturnValueOnce(of(false));

      // Act
      const cancelled = await service.importDraft(completeDraft());
      const afterCancel = state.versionType();
      const imported = await service.importDraft(completeDraft());

      // Assert
      expect(cancelled).toBe('cancelled');
      expect(afterCancel).toBe(ChecklistVersionType.Simplified);
      expect(imported).toBe('imported');
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
    });

    // Cenário: troca que não é subida, com respostas da pessoa.
    // Objetivo: recusa com aviso, sem enviar nada.
    it.each([
      ['Simplified over Minimal', ChecklistVersionType.Minimal, ChecklistVersionType.Simplified],
      ['Minimal over Simplified', ChecklistVersionType.Simplified, ChecklistVersionType.Minimal],
      ['Simplified over Complete', ChecklistVersionType.Complete, ChecklistVersionType.Simplified],
    ])('should refuse %s when the checklist has answers', async (_label, current, fileEdition) => {
      // Arrange
      isAuthenticated = false;
      if (current === ChecklistVersionType.Simplified) {
        await openSimplified();
      } else if (current === ChecklistVersionType.Complete) {
        await catalog.ensureEditionActive(ChecklistVersionType.Complete);
        state.initializeSchema(catalog.current()!);
        state.setVersionType(ChecklistVersionType.Complete);
      }
      answerRope();
      const saveSpy = jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);

      // Act
      const result = await service.importDraft({
        ...completeDraft(),
        versionType: fileEdition,
      });

      // Assert
      expect(result).toBe('refused');
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(saveSpy).not.toHaveBeenCalled();
      expect(state.versionType()).toBe(current);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Enjoy,
      );
      httpMock.expectNone(CURRENT_URL);
    });

    // Cenário: Simplificada vazia importa um JSON da Completa.
    // Objetivo: 4→1 sem respostas segue a subida, sem confirmação.
    it('should upgrade without confirm when importing Complete over empty Simplified', async () => {
      // Arrange
      isAuthenticated = false;
      await openSimplified();
      jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);

      // Act
      const result = await service.importDraft(completeDraft());

      // Assert
      expect(result).toBe('imported');
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(state.versionType()).toBe(ChecklistVersionType.Complete);
    });

    // Cenário: Mínima vazia importa um JSON da Simplificada.
    // Objetivo: começa um novo na edição do arquivo e importa.
    it('should start a new Simplified checklist when importing it over an empty Minimal', async () => {
      // Arrange
      isAuthenticated = false;
      jest.spyOn(autosave, 'saveNow').mockResolvedValue(true);

      // Act
      const result = await service.importDraft(simplifiedDraft());

      // Assert
      expect(result).toBe('imported');
      expect(state.versionType()).toBe(ChecklistVersionType.Simplified);
      expect(state.answers()[EDITION_SHARED_ITEM_ID].primaryScale).toBe(
        ChecklistScaleLevelType.Enjoy,
      );
      expect(confirmSpy).not.toHaveBeenCalled();
    });
  });
});
