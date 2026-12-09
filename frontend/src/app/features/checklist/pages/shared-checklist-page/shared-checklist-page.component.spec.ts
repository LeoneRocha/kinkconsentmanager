import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ChecklistSchema } from '../../../../core/models';
import { SCHEMA_REPOSITORY_TOKEN } from '../../../../core/repositories';
import { API_BASE_URL } from '../../../../core/services';
import { SharedChecklistPageComponent } from './shared-checklist-page.component';

const MOCK_SCHEMA = {
  schemaVersion: '1.0.0',
  scales: [],
  groups: [],
  participantRoles: [],
} as unknown as ChecklistSchema;

describe('SharedChecklistPageComponent', () => {
  let fixture: ComponentFixture<SharedChecklistPageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedChecklistPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: '' },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) =>
                  key === 'token' ? '11111111-1111-4111-8111-111111111111' : null,
              },
              queryParamMap: {
                get: (key: string) => (key === 'layout' ? 'classic' : null),
              },
            },
          },
        },
        {
          provide: SCHEMA_REPOSITORY_TOKEN,
          useValue: {
            getChecklistSchema: () => of(MOCK_SCHEMA),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SharedChecklistPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load shared checklist and use classic layout from query param', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne(
      '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
    );
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();

    expect(fixture.componentInstance['selectedLayout']()).toBe('classic');
    expect(fixture.componentInstance['status']()).toBe('ready');
    expect(fixture.componentInstance['owner']()).toBe('user.kink');
    expect(fixture.componentInstance['previewTexts']()?.owner).toBe('user.kink');
    expect(fixture.nativeElement.querySelector('[data-testid="shared-owner-card"]')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="profile-interests-preview"]'),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-owner"]')?.textContent,
    ).toContain('user.kink');
    expect(fixture.nativeElement.querySelector('[data-action="back"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Backup');
    expect(fixture.componentInstance['styleStepExpanded']()).toBe(false);
    expect(fixture.componentInstance['exportStepExpanded']()).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-layout="modern"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-export-actions-toolbar')).toBeNull();

    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('[data-testid="shared-style-step-toggle"]')!.click();
    fixture.detectChanges();
    expect(hostEl.querySelector('[data-layout="modern"]')).not.toBeNull();

    hostEl.querySelector<HTMLButtonElement>('[data-testid="shared-export-step-toggle"]')!.click();
    fixture.detectChanges();
    expect(hostEl.querySelector('app-export-actions-toolbar')).not.toBeNull();
  });

  it('should show not found for invalid token without calling API', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [SharedChecklistPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: '' },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: () => 'not-a-guid' },
              queryParamMap: { get: () => null },
            },
          },
        },
        {
          provide: SCHEMA_REPOSITORY_TOKEN,
          useValue: { getChecklistSchema: () => of(MOCK_SCHEMA) },
        },
      ],
    }).compileComponents();

    const invalidFixture = TestBed.createComponent(SharedChecklistPageComponent);
    invalidFixture.detectChanges();
    expect(invalidFixture.componentInstance['status']()).toBe('not_found');
  });

  it('should render profile interests section after checklist when profile is present without showing include toggle', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne(
      '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
    );
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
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
      },
    });
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const profilePreview = hostEl.querySelector('[data-testid="profile-interests-preview"]');
    expect(profilePreview).not.toBeNull();
    expect(profilePreview?.textContent).toContain('top');
    expect(profilePreview?.textContent).not.toContain('Luna');
    expect(hostEl.querySelector('[data-testid="share-include-profile-toggle"]')).toBeNull();
    expect(fixture.componentInstance['previewTexts']()?.profileSection?.fields.length).toBe(7);
    expect(hostEl.querySelector('[data-testid="preview-expires-at"]')).toBeNull();
  });

  it('should render expiration date and countdown only in visible HTML preview when expiresAtUtc is present', () => {
    const futureIso = new Date(Date.now() + (2 * 24 + 5) * 3_600_000 + 60_000).toISOString();
    fixture.detectChanges();

    const req = httpMock.expectOne(
      '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
    );
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'Luna',
        expiresAtUtc: futureIso,
      },
    });
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const htmlExpires = hostEl.querySelector(
      '.shared-page__preview-scroll [data-testid="preview-expires-at"]',
    );
    const pngExpires = hostEl.querySelector(
      '#pngCaptureContainer [data-testid="preview-expires-at"]',
    );

    expect(htmlExpires).not.toBeNull();
    expect(pngExpires).toBeNull();
    expect(fixture.componentInstance['expiresAtDisplay']()).toBeTruthy();
  });
});
