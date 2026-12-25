import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { CloudChecklistDto, UpsertCloudChecklistRequest } from '../models';
import { API_BASE_URL } from './base-data.service';
import { ChecklistCloudApiService } from './checklist-cloud-api.service';

const MOCK_CLOUD_CHECKLIST: CloudChecklistDto = {
  id: 10,
  schemaVersion: '1.0.0',
  language: 'pt-BR',
  answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
  clientUpdatedAtUtc: '2026-11-27T12:00:00.000Z',
  version: 2,
  status: 'InProgress',
  isComplete: false,
  completedAtUtc: null,
  isShareEnabled: false,
  shareToken: null,
  sharedAtUtc: null,
  createdAt: '2026-11-27T11:00:00.000Z',
  updatedAt: '2026-11-27T12:00:00.000Z',
};

describe('ChecklistCloudApiService', () => {
  let service: ChecklistCloudApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
      ],
    });

    service = TestBed.inject(ChecklistCloudApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jest.restoreAllMocks();
  });

  // Cenário: Consulta GET /api/v1/checklists/current retornando 200 OK e 404 Not Found.
  // Objetivo: Desempacotar CloudChecklistDto em 200 e mapear 404 para null sem lançar erro.
  it('should return CloudChecklistDto on 200 and null on 404', () => {
    let found: CloudChecklistDto | null | undefined;
    let missing: CloudChecklistDto | null | undefined = MOCK_CLOUD_CHECKLIST;

    service.getCurrentChecklist().subscribe((res) => {
      found = res;
    });
    const req200 = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(req200.request.method).toBe('GET');
    req200.flush({ isSuccess: true, statusCode: 200, data: MOCK_CLOUD_CHECKLIST });
    expect(found).toEqual(MOCK_CLOUD_CHECKLIST);

    service.getCurrentChecklist().subscribe((res) => {
      missing = res;
    });
    const req404 = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    req404.flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' });
    expect(missing).toBeNull();
  });

  // Cenário: Envio de PUT /api/v1/checklists/current com sucesso (200) e conflito de versão (409).
  // Objetivo: Garantir retorno do DTO atualizado em 200 e propagação de HttpErrorResponse em 409.
  it('should upsert checklist via PUT and propagate 409 conflict', () => {
    const payload: UpsertCloudChecklistRequest = {
      schemaVersion: '1.0.0',
      language: 'pt-BR',
      answersJson: '{"item_rope":{"primaryScale":"favorite"}}',
      clientUpdatedAtUtc: '2026-11-27T12:05:00.000Z',
      expectedVersion: 1,
    };

    let updated: CloudChecklistDto | undefined;
    service.upsertCurrentChecklist(payload).subscribe((res) => {
      updated = res;
    });
    const putReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual(payload);
    putReq.flush({ isSuccess: true, statusCode: 200, data: MOCK_CLOUD_CHECKLIST });
    expect(updated).toEqual(MOCK_CLOUD_CHECKLIST);

    let conflictStatus: number | undefined;
    service.upsertCurrentChecklist(payload).subscribe({
      error: (err: HttpErrorResponse) => {
        conflictStatus = err.status;
      },
    });
    const conflictReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    conflictReq.flush(
      { isSuccess: false, statusCode: 409, messageKey: 'Checklist.VersionConflict' },
      { status: 409, statusText: 'Conflict' },
    );
    expect(conflictStatus).toBe(409);
  });

  // Cenário: Exclusão remota via DELETE /api/v1/checklists/current.
  // Objetivo: Confirmar método HTTP DELETE e retorno booleano true.
  it('should delete checklist via DELETE /api/v1/checklists/current', () => {
    let deleted = false;
    service.deleteCurrentChecklist().subscribe((res) => {
      deleted = res;
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(req.request.method).toBe('DELETE');
    req.flush({ isSuccess: true, statusCode: 200, data: true });
    expect(deleted).toBe(true);
  });

  it('should generate share token via POST /api/v1/checklists/current/share', () => {
    const share = {
      shareToken: '11111111-1111-4111-8111-111111111111',
      isShareEnabled: true,
      sharedAtUtc: '2026-11-28T12:00:00.000Z',
      status: 'Completed' as const,
      label: '2026-12-05 12:00 UTC',
      expiresAtUtc: null,
      canEditShareMetadata: false,
    };

    let result: typeof share | undefined;
    service.generateShareToken(true).subscribe((res) => {
      result = res as typeof share;
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/checklists/current/share');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ regenerate: true });
    req.flush({ isSuccess: true, statusCode: 200, data: share });
    expect(result).toEqual(share);
  });

  it('should include includeProfile flag in generateShareToken body when specified', () => {
    const share = {
      shareToken: '11111111-1111-4111-8111-111111111111',
      isShareEnabled: true,
      sharedAtUtc: '2026-11-28T12:00:00.000Z',
      status: 'Completed' as const,
      label: '2026-12-05 12:00 UTC',
      expiresAtUtc: null,
      canEditShareMetadata: false,
      includeProfile: true,
    };

    let result: typeof share | undefined;
    service.generateShareToken(false, { includeProfile: true }).subscribe((res) => {
      result = res as typeof share;
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/checklists/current/share');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ regenerate: false, includeProfile: true });
    req.flush({ isSuccess: true, statusCode: 200, data: share });
    expect(result).toEqual(share);
  });

  // Cenário: Envio explícito de allowPartnerExport=false na geração/alternância do link.
  // Objetivo: Garantir que false não seja omitido do corpo JSON e que undefined continue omitido.
  it('should include allowPartnerExport=false in generateShareToken body when specified', () => {
    // Arrange
    const share = {
      shareToken: '11111111-1111-4111-8111-111111111111',
      isShareEnabled: true,
      sharedAtUtc: '2026-11-28T12:00:00.000Z',
      status: 'Completed' as const,
      label: '2026-12-05 12:00 UTC',
      expiresAtUtc: null,
      canEditShareMetadata: false,
      allowPartnerExport: false,
    };

    // Act
    service.generateShareToken(false, { allowPartnerExport: false }).subscribe();

    // Assert
    const req = httpMock.expectOne('https://api.example.test/api/v1/checklists/current/share');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ regenerate: false, allowPartnerExport: false });
    req.flush({ isSuccess: true, statusCode: 200, data: share });
  });

  it('should update share metadata via PATCH /api/v1/checklists/current/share', () => {
    const share = {
      shareToken: '11111111-1111-4111-8111-111111111111',
      isShareEnabled: true,
      sharedAtUtc: '2026-11-28T12:00:00.000Z',
      status: 'Completed' as const,
      label: 'Partner A',
      expiresAtUtc: '2027-01-04T12:00:00.000Z',
      canEditShareMetadata: true,
    };

    let result: typeof share | undefined;
    service.updateShareMetadata({ label: 'Partner A', expiresPreset: '30' }).subscribe((res) => {
      result = res as typeof share;
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/checklists/current/share');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ label: 'Partner A', expiresPreset: '30' });
    req.flush({ isSuccess: true, statusCode: 200, data: share });
    expect(result).toEqual(share);
  });

  it('should revoke share token via DELETE /api/v1/checklists/current/share', () => {
    let revoked = false;
    service.revokeShareToken().subscribe((res) => {
      revoked = res;
    });

    const req = httpMock.expectOne('https://api.example.test/api/v1/checklists/current/share');
    expect(req.request.method).toBe('DELETE');
    req.flush({ isSuccess: true, statusCode: 200, data: true });
    expect(revoked).toBe(true);
  });

  // Cenário: Qualquer chamada de checklist (GET, PUT, DELETE) sai da API on-line.
  // Objetivo: Garantir que só o Accept-Language acompanha as requisições da conta; o formato vem do conteúdo, sem cabeçalho customizado.
  it('should not send any custom answers format header on checklist calls', () => {
    service.getCurrentChecklist().subscribe();
    const getReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(getReq.request.headers.has('X-KCM-Answers-Format')).toBe(false);
    expect(getReq.request.headers.get('Accept-Language')).toBe('pt-BR');
    getReq.flush({ isSuccess: true, statusCode: 200, data: MOCK_CLOUD_CHECKLIST });

    service.deleteCurrentChecklist().subscribe();
    const delReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(delReq.request.headers.has('X-KCM-Answers-Format')).toBe(false);
    delReq.flush({ isSuccess: true, statusCode: 200, data: true });
  });
});
