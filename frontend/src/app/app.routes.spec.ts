import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { AuthService, TERMS_ACCEPTANCE_CONFIG } from './core/services';
import { DashboardPageComponent } from './features/dashboard';

const EXPLORE_AND_LEGACY_URLS = ['/explore', '/dashboard'];

/** Componente da rota folha ativa, sem precisar renderizar a tela. */
function activeComponent(router: Router): unknown {
  let current: ActivatedRouteSnapshot = router.routerState.snapshot.root;
  while (current.firstChild) {
    current = current.firstChild;
  }
  return current.component;
}

function setup(session: { authenticated: boolean; needsTerms: boolean }): Router {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: TERMS_ACCEPTANCE_CONFIG, useValue: { enabled: true, currentVersion: '1.0.0' } },
      {
        provide: AuthService,
        useValue: {
          waitForSessionReady: () => Promise.resolve(true),
          isAuthenticated: () => session.authenticated,
          needsTermsAcceptance: () => session.needsTerms,
        },
      },
    ],
  });
  return TestBed.inject(Router);
}

describe('app.routes: Explore', () => {
  // Cenário: link antigo /dashboard com query string e fragmento.
  // Objetivo: chegar a /explore sem perder nenhum dos dois.
  it('should redirect /dashboard to /explore preserving query and fragment', async () => {
    const router = setup({ authenticated: false, needsTerms: false });

    await router.navigateByUrl('/dashboard?a=1&b=2#sec');

    expect(router.url).toBe('/explore?a=1&b=2#sec');
  });

  // Cenário: visitante abre o endereço novo e o antigo.
  // Objetivo: os dois abrem a mesma tela, sem exigir login.
  it.each(EXPLORE_AND_LEGACY_URLS)('should open the same screen from %s', async (url) => {
    const router = setup({ authenticated: false, needsTerms: false });

    await router.navigateByUrl(url);

    expect(router.url).toBe('/explore');
    expect(activeComponent(router)).toBe(DashboardPageComponent);
  });

  // Cenário: usuário autenticado com Termos pendentes usa o endereço novo ou o antigo.
  // Objetivo: o guard trata os dois igual e devolve o returnUrl novo.
  it.each(EXPLORE_AND_LEGACY_URLS)('should apply the terms guard to %s', async (url) => {
    const router = setup({ authenticated: true, needsTerms: true });

    await router.navigateByUrl(url);

    expect(router.url).toBe('/terms/accept?returnUrl=%2Fexplore');
  });
});
