import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import {
  ANSWERS_FORMAT_HEADER_NAME,
  ANSWERS_FORMAT_PUBLIC_VALUE,
  SharedChecklistPublicDto,
} from '../models';
import { API_BASE_URL } from './base-data.service';
import { SharedChecklistApiService } from './shared-checklist-api.service';

describe('SharedChecklistApiService', () => {
  let service: SharedChecklistApiService;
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

    service = TestBed.inject(SharedChecklistApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should get shared checklist by token', () => {
    const token = '11111111-1111-4111-8111-111111111111';
    const dto: SharedChecklistPublicDto = {
      schemaVersion: '1.0.0',
      language: 'pt-BR',
      answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
      completedAtUtc: '2026-11-28T12:00:00.000Z',
      updatedAt: '2026-11-28T12:00:00.000Z',
      owner: 'user.kink',
    };

    let result: SharedChecklistPublicDto | undefined;
    service.getSharedChecklist(token).subscribe((res) => {
      result = res;
    });

    const req = httpMock.expectOne(`https://api.example.test/api/v1/shared-checklists/${token}`);
    expect(req.request.method).toBe('GET');
    req.flush({ isSuccess: true, statusCode: 200, data: dto });
    expect(result).toEqual(dto);
  });

  it('should preserve optional Zero-PII profile snapshot when returned', () => {
    const token = '22222222-2222-4222-8222-222222222222';
    const dto: SharedChecklistPublicDto = {
      schemaVersion: '1.0.0',
      language: 'en-US',
      answersJson: '{}',
      completedAtUtc: '2026-12-05T12:00:00.000Z',
      updatedAt: '2026-12-05T12:00:00.000Z',
      owner: 'Luna',
      profile: {
        displayName: 'Luna',
        roles: ['top'],
        painTolerance: 'medium',
        theoreticalExperience: '0_3',
        theoreticalExperienceYears: null,
        practicalExperience: 'none',
        practicalExperienceYears: null,
        relationshipTypes: [{ kind: 'monogamy', customText: null }],
        locations: [{ kind: 'private', customText: null }],
        interestCategories: [{ kind: 'bondage', customText: null }],
        capturedAtUtc: '2026-12-05T12:00:00.000Z',
      },
    };

    let result: SharedChecklistPublicDto | undefined;
    service.getSharedChecklist(token).subscribe((res) => {
      result = res;
    });

    const req = httpMock.expectOne(`https://api.example.test/api/v1/shared-checklists/${token}`);
    req.flush({ isSuccess: true, statusCode: 200, data: dto });
    expect(result?.profile?.displayName).toBe('Luna');
  });

  // Cenário: Consulta pública de checklist compartilhado.
  // Objetivo: Garantir que o cabeçalho X-KCM-Answers-Format: 2 é enviado, pedindo a resposta em v2.
  it('should send the answers format header when reading a shared checklist', () => {
    const token = '33333333-3333-4333-8333-333333333333';

    service.getSharedChecklist(token).subscribe();

    const req = httpMock.expectOne(`https://api.example.test/api/v1/shared-checklists/${token}`);
    expect(req.request.headers.get(ANSWERS_FORMAT_HEADER_NAME)).toBe(ANSWERS_FORMAT_PUBLIC_VALUE);
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '2.0',
        language: 'pt-BR',
        answersJson: '{}',
        completedAtUtc: null,
        updatedAt: '2026-12-05T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
  });
});
