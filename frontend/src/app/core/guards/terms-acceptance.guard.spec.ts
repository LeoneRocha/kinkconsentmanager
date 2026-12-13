import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { firstValueFrom, Observable, of } from 'rxjs';
import {
  AuthService,
  I18nService,
  TERMS_ACCEPTANCE_CONFIG,
  TermsAcceptanceModalService,
  UiFeedbackHostService,
} from '../services';
import { isTermsRequiredUrl } from './terms-acceptance-routes';
import { termsAcceptanceGuard } from './terms-acceptance.guard';

describe('termsAcceptanceGuard', () => {
  let isAuthenticatedSignal: ReturnType<typeof signal<boolean>>;
  let needsTermsSignal: ReturnType<typeof signal<boolean>>;
  let ensureTermsAcceptedMock: jest.Mock;
  let warningMock: jest.Mock;

  beforeEach(() => {
    isAuthenticatedSignal = signal(false);
    needsTermsSignal = signal(false);
    ensureTermsAcceptedMock = jest.fn(() => of(true));
    warningMock = jest.fn();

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
        {
          provide: TermsAcceptanceModalService,
          useValue: { ensureTermsAccepted: ensureTermsAcceptedMock },
        },
        {
          provide: UiFeedbackHostService,
          useValue: { warning: warningMock },
        },
        {
          provide: I18nService,
          useValue: { translateUi: (key: string) => key },
        },
      ],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Visitante anônimo ou usuário autenticado que já aceitou os termos.
  // Objetivo: Liberar a rota sem abrir o popup.
  it('should allow anonymous users and authenticated users who already accepted terms', () => {
    const anonymousResult = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, {} as never),
    );
    expect(anonymousResult).toBe(true);

    isAuthenticatedSignal.set(true);
    needsTermsSignal.set(false);
    const acceptedResult = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, {} as never),
    );
    expect(acceptedResult).toBe(true);
    expect(ensureTermsAcceptedMock).not.toHaveBeenCalled();
  });

  // Cenário: Usuário autenticado sem aceite tenta acessar checklist/perfil e aceita ou ignora no popup.
  // Objetivo: Permitir após aceite e bloquear (UrlTree/false + aviso) quando ignorado.
  it('should allow navigation when user accepts in modal and block with warning when ignored', async () => {
    isAuthenticatedSignal.set(true);
    needsTermsSignal.set(true);
    ensureTermsAcceptedMock.mockReturnValueOnce(of(true));

    const acceptedObs = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, {} as never),
    ) as Observable<boolean | UrlTree>;
    await expect(firstValueFrom(acceptedObs)).resolves.toBe(true);

    ensureTermsAcceptedMock.mockReturnValueOnce(of(false));
    const router = TestBed.inject(Router);
    const rejectedObs = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, {} as never),
    ) as Observable<boolean | UrlTree>;
    const result = await firstValueFrom(rejectedObs);

    expect(warningMock).toHaveBeenCalledWith('termsAcceptanceBlockedNotice');
    expect(result === false || router.serializeUrl(result as UrlTree) === '/dashboard').toBe(true);
  });

  it('should identify terms-protected route prefixes cleanly', () => {
    expect(isTermsRequiredUrl('/checklist')).toBe(true);
    expect(isTermsRequiredUrl('/checklist/fill?mode=quick')).toBe(true);
    expect(isTermsRequiredUrl('/profile')).toBe(true);
    expect(isTermsRequiredUrl('/dashboard')).toBe(false);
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
        {
          provide: TermsAcceptanceModalService,
          useValue: { ensureTermsAccepted: ensureTermsAcceptedMock },
        },
        { provide: UiFeedbackHostService, useValue: { warning: warningMock } },
        { provide: I18nService, useValue: { translateUi: (key: string) => key } },
      ],
    });

    const result = TestBed.runInInjectionContext(() =>
      termsAcceptanceGuard({} as never, {} as never),
    );

    expect(result).toBe(true);
    expect(ensureTermsAcceptedMock).not.toHaveBeenCalled();
  });
});
