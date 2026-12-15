import {
  ChecklistItemOriginType,
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
} from '../models/enums';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { buildGroup, buildSchema, fixtureUid } from '../testing/checklist-schema.fixtures';
import { AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';
import { ChecklistAutosaveService } from './checklist-autosave.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistSessionService } from './checklist-session.service';
import { ChecklistStateService } from './checklist-state.service';

const COLLECTION_URL = 'https://api.example.test/api/v1/checklists';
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

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    isAuthenticated = true;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: AuthService, useValue: { isAuthenticated: () => isAuthenticated } },
      ],
    });

    const schema = buildSchema({
      groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
    });
    TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);
    state = TestBed.inject(ChecklistStateService);
    state.initializeSchema(schema);
    jest.spyOn(TestBed.inject(ChecklistAutosaveService), 'clearLocalOnly').mockResolvedValue();

    service = TestBed.inject(ChecklistSessionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: usuário logado escolhe "Iniciar novo".
  // Objetivo: o POST não leva cabeçalho customizado de formato e a resposta prefilled é aplicada, sem contar no progresso.
  it('should POST without a custom format header and apply prefilled answers when logged in', async () => {
    const promise = service.startNew();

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

    const result = await service.startNew();

    httpMock.expectNone(COLLECTION_URL);
    expect(result).toBe(true);
    expect(state.answers()).toEqual({});
  });

  // Cenário: o POST falha com 500.
  // Objetivo: o usuário não é bloqueado pelo pré-preenchimento e o checklist segue vazio.
  it('should continue empty when the POST fails', async () => {
    const promise = service.startNew();

    httpMock.expectOne(COLLECTION_URL).flush({}, { status: 500, statusText: 'Server Error' });

    expect(await promise).toBe(false);
    expect(state.answers()).toEqual({});
  });

  // Cenário: o perfil muda depois que o checklist recebeu a cópia pré-preenchida.
  // Objetivo: D-14, o checklist aberto mantém a cópia e não é sobrescrito.
  it('should keep the prefilled copy when a later profile prefill arrives (D-14)', async () => {
    const promise = service.startNew();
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
});
