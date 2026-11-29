import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { SharedChecklistPublicDto } from '../models';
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
});
