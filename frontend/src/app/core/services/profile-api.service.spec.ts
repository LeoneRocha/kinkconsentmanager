import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { UpsertUserProfileRequest, UserProfileDto } from '../models';
import { API_BASE_URL } from './base-data.service';
import { ProfileApiService } from './profile-api.service';

const MOCK_PROFILE: UserProfileDto = {
  id: 7,
  displayName: 'Nick',
  roles: ['top'],
  painTolerance: 'medium',
  theoreticalExperience: '0_3',
  theoreticalExperienceYears: null,
  practicalExperience: 'custom',
  practicalExperienceYears: 4,
  relationshipTypes: [{ kind: 'monogamy', customText: null }],
  locations: [{ kind: 'private', customText: null }],
  interestCategories: [{ kind: 'bondage', customText: null }],
  accountKind: 'General',
  planTier: 'Free',
  createdAt: '2026-12-05T12:00:00.000Z',
  updatedAt: '2026-12-05T12:00:00.000Z',
};

describe('ProfileApiService', () => {
  let service: ProfileApiService;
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

    service = TestBed.inject(ProfileApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should return UserProfileDto on 200 and null on 404', () => {
    let found: UserProfileDto | null | undefined;
    let missing: UserProfileDto | null | undefined = MOCK_PROFILE;

    service.getProfile().subscribe((res) => {
      found = res;
    });
    const req200 = httpMock.expectOne('https://api.example.test/api/v1/profile');
    expect(req200.request.method).toBe('GET');
    req200.flush({ isSuccess: true, statusCode: 200, data: MOCK_PROFILE });
    expect(found).toEqual(MOCK_PROFILE);

    service.getProfile().subscribe((res) => {
      missing = res;
    });
    const req404 = httpMock.expectOne('https://api.example.test/api/v1/profile');
    req404.flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' });
    expect(missing).toBeNull();
  });

  it('should upsert profile via PUT and propagate validation errors', () => {
    const payload: UpsertUserProfileRequest = {
      displayName: 'Nick',
      roles: ['top'],
      painTolerance: 'medium',
      theoreticalExperience: 'none',
      theoreticalExperienceYears: null,
      practicalExperience: 'none',
      practicalExperienceYears: null,
      relationshipTypes: [],
      locations: [],
      interestCategories: [],
    };

    let updated: UserProfileDto | undefined;
    service.upsertProfile(payload).subscribe((res) => {
      updated = res;
    });
    const putReq = httpMock.expectOne('https://api.example.test/api/v1/profile');
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual(payload);
    putReq.flush({ isSuccess: true, statusCode: 200, data: MOCK_PROFILE });
    expect(updated).toEqual(MOCK_PROFILE);

    let errorStatus: number | undefined;
    service.upsertProfile(payload).subscribe({
      error: (err: HttpErrorResponse) => {
        errorStatus = err.status;
      },
    });
    const errReq = httpMock.expectOne('https://api.example.test/api/v1/profile');
    errReq.flush(
      { isSuccess: false, statusCode: 422, messageKey: 'Profile.ValidationFailed' },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    expect(errorStatus).toBe(422);
  });
});
