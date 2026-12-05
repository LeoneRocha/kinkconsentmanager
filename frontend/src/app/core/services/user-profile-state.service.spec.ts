import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { AUTH_SESSION_STORAGE_KEY, AuthService, UserProfileStateService } from './index';

describe('UserProfileStateService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  function seedAuthenticatedSession(): void {
    localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        user: {
          id: 1,
          login: 'senhorleo',
          isActive: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
        accessToken: 'token',
        refreshToken: 'refresh',
        expiresAtUtc: new Date(Date.now() + 60_000).toISOString(),
      }),
    );
  }

  // Cenário: Sessão autenticada sem perfil salvo.
  // Objetivo: publicDisplayName cai no login até existir DisplayName.
  it('should fall back to login when profile is missing', async () => {
    seedAuthenticatedSession();

    const service = TestBed.inject(UserProfileStateService);
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(ApplicationRef).tick();

    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(true);
    expect(service.publicDisplayName()).toBe('senhorleo');

    const loadPromise = service.ensureLoadedAsync();
    const req = http.expectOne('/api/v1/profile');
    req.flush(null, { status: 404, statusText: 'Not Found' });
    await loadPromise;

    expect(service.displayName()).toBeNull();
    expect(service.publicDisplayName()).toBe('senhorleo');
    http.verify();
  });

  // Cenário: Perfil com nick distinto do login; export aguarda ensureLoadedAsync.
  // Objetivo: publicDisplayName usa o DisplayName e setDisplayName atualiza na hora.
  it('should prefer displayName from profile and accept local updates', async () => {
    seedAuthenticatedSession();

    const service = TestBed.inject(UserProfileStateService);
    const http = TestBed.inject(HttpTestingController);

    const loadPromise = service.ensureLoadedAsync();
    const req = http.expectOne('/api/v1/profile');
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 9,
        displayName: 'Senhor Leo',
        roles: ['switch'],
        painTolerance: 'medium',
        theoreticalExperience: 'none',
        theoreticalExperienceYears: null,
        practicalExperience: 'none',
        practicalExperienceYears: null,
        relationshipTypes: [],
        locations: [],
        interestCategories: [],
        accountKind: 'General',
        planTier: 'Free',
      },
    });
    await loadPromise;

    expect(service.publicDisplayName()).toBe('Senhor Leo');

    service.setDisplayName('Leo Nick');
    expect(service.publicDisplayName()).toBe('Leo Nick');
    http.verify();
  });
});
