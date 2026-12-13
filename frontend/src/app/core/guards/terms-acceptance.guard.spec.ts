import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { AuthService, TERMS_ACCEPTANCE_CONFIG } from '../services';
import { isTermsRequiredUrl } from './terms-acceptance-routes';
import { termsAcceptanceGuard } from './terms-acceptance.guard';

describe('termsAcceptanceGuard', () => {
  let isAuthenticatedSignal: ReturnType<typeof signal<boolean>>;
  let needsTermsSignal: ReturnType<typeof signal<boolean>>;

  beforeEach(() => {
    isAuthenticatedSignal = signal(false);
    needsTermsSignal = signal(false);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: isAuthenticatedSignal.asReadonly(),
            needsTermsAcceptance: needsTermsSignal.asReadonly(),
          },
        },
      ],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Visitante anônimo ou usuário autenticado que já aceitou os termos.
  // Objetivo: Liberar a rota sem redirecionar para /terms/accept.
  it('should allow anonymous users and authenticated users who already accepted terms', () => {
    const anonymousResult = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, { url: '/checklist' } as never),
    );
    expect(anonymousResult).toBe(true);

    isAuthenticatedSignal.set(true);
    needsTermsSignal.set(false);
    const acceptedResult = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, { url: '/profile' } as never),
    );
    expect(acceptedResult).toBe(true);
  });

  // Cenário: Usuário autenticado sem aceite tenta entrar no dashboard, checklist ou perfil.
  // Objetivo: Bloquear entrada e redirecionar imediatamente para /terms/accept preservando returnUrl.
  it('should redirect authenticated user without accepted terms to /terms/accept with returnUrl', () => {
    isAuthenticatedSignal.set(true);
    needsTermsSignal.set(true);
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, { url: '/checklist/fill?mode=quick' } as never),
    ) as UrlTree;

    expect(router.serializeUrl(result)).toBe(
      '/terms/accept?returnUrl=%2Fchecklist%2Ffill%3Fmode%3Dquick',
    );
  });

  it('should identify terms-protected route prefixes cleanly', () => {
    expect(isTermsRequiredUrl('/dashboard')).toBe(true);
    expect(isTermsRequiredUrl('/checklist')).toBe(true);
    expect(isTermsRequiredUrl('/checklist/fill?mode=quick')).toBe(true);
    expect(isTermsRequiredUrl('/profile')).toBe(true);
    expect(isTermsRequiredUrl('/terms')).toBe(false);
  });

  it('should allow navigation immediately when TERMS_ACCEPTANCE_CONFIG.enabled is false', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: TERMS_ACCEPTANCE_CONFIG,
          useValue: { enabled: false, currentVersion: '1.0.0' },
        },
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => true,
            needsTermsAcceptance: () => true,
          },
        },
      ],
    });

    const result = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, { url: '/dashboard' } as never),
    );

    expect(result).toBe(true);
  });
});
