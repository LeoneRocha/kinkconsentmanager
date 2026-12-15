import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { TermsAcceptanceRedirectService } from './terms-acceptance-redirect.service';

describe('TermsAcceptanceRedirectService', () => {
  let needsTerms: ReturnType<typeof signal<boolean>>;
  let navigate: jest.Mock;
  let currentUrl: string;

  function setup(): void {
    needsTerms = signal(false);
    navigate = jest.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { needsTermsAcceptance: needsTerms.asReadonly() } },
        {
          provide: Router,
          useValue: {
            get url() {
              return currentUrl;
            },
            navigate,
          },
        },
      ],
    });
    TestBed.inject(TermsAcceptanceRedirectService);
    TestBed.tick();
  }

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: A sessão chega tarde (após o timeout do guard) com Termos pendentes numa rota protegida.
  // Objetivo: Navegar para /terms/accept preservando o returnUrl.
  it('should redirect to terms acceptance when a late session needs terms on a protected url', () => {
    currentUrl = '/checklist/fill?mode=quick';
    setup();

    needsTerms.set(true);
    TestBed.tick();

    expect(navigate).toHaveBeenCalledWith(['/terms/accept'], {
      queryParams: { returnUrl: '/checklist/fill?mode=quick' },
      replaceUrl: true,
    });
  });

  // Cenário: Termos pendentes, mas o usuário está numa rota pública.
  // Objetivo: Não redirecionar.
  it('should not redirect on public urls', () => {
    currentUrl = '/about';
    setup();

    needsTerms.set(true);
    TestBed.tick();

    expect(navigate).not.toHaveBeenCalled();
  });

  // Cenário: Termos já aceitos.
  // Objetivo: Não redirecionar.
  it('should not redirect when terms are already accepted', () => {
    currentUrl = '/dashboard';
    setup();

    TestBed.tick();

    expect(navigate).not.toHaveBeenCalled();
  });
});
