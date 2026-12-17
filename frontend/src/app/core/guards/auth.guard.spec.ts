import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { APP_ROUTE_COMMANDS, APP_ROUTE_URLS } from '../routes';
import { AuthService } from '../services';
import { isAuthRequiredUrl } from './auth-required-routes';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  let auth: { isAuthenticated: jest.Mock; waitForSessionReady: jest.Mock };
  let router: Router;

  beforeEach(() => {
    auth = {
      isAuthenticated: jest.fn(),
      waitForSessionReady: jest.fn().mockResolvedValue(true),
    };

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });

    router = TestBed.inject(Router);
  });

  // Cenário: Sessão válida ao acessar rota protegida.
  // Objetivo: Permitir a navegação sem redirecionar.
  it('should allow activation when the user is authenticated', async () => {
    auth.isAuthenticated.mockReturnValue(true);

    const result = await TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

    expect(auth.waitForSessionReady).toHaveBeenCalled();
    expect(result).toBe(true);
  });

  // Cenário: Acesso a rota protegida sem sessão.
  // Objetivo: Redirecionar para `/signin`.
  it('should redirect to signin when the user is not authenticated', async () => {
    auth.isAuthenticated.mockReturnValue(false);

    const result = await TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe(
      router.serializeUrl(router.createUrlTree(APP_ROUTE_COMMANDS.signin)),
    );
  });

  // Cenário: Acesso a rota protegida sem sessão com URL de destino.
  // Objetivo: Redirecionar para `/signin` com `returnUrl` igual à URL pedida.
  it('should pass the requested url as returnUrl when redirecting to signin', async () => {
    auth.isAuthenticated.mockReturnValue(false);

    const result = await TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: '/profile?tab=1' } as never),
    );

    expect(router.serializeUrl(result as UrlTree)).toBe(
      router.serializeUrl(
        router.createUrlTree(APP_ROUTE_COMMANDS.signin, {
          queryParams: { returnUrl: '/profile?tab=1' },
        }),
      ),
    );
  });

  // Cenário: O refresh da sessão estoura o tempo (waitForSessionReady resolve false) sem sessão.
  // Objetivo: Não travar a navegação e seguir o fluxo de não autenticado (redirecionar ao login).
  it('should redirect to signin when waiting for the session times out', async () => {
    auth.waitForSessionReady.mockResolvedValue(false);
    auth.isAuthenticated.mockReturnValue(false);

    const result = await TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

    expect(result).toBeInstanceOf(UrlTree);
  });

  // Cenário: A sessão é restaurada enquanto o guard aguarda sessionReady.
  // Objetivo: Avaliar a autenticação somente depois da espera e liberar a rota.
  it('should wait for the session before evaluating authentication', async () => {
    let ready = false;
    auth.waitForSessionReady.mockImplementation(async () => {
      ready = true;
      return true;
    });
    auth.isAuthenticated.mockImplementation(() => ready);

    const result = await TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

    expect(result).toBe(true);
  });
});

describe('isAuthRequiredUrl', () => {
  // Cenário: URL autenticada vs pública.
  // Objetivo: Identificar `/profile` (e subpaths) como rotas que exigem sessão.
  it('should detect profile routes and ignore public paths', () => {
    expect(isAuthRequiredUrl(APP_ROUTE_URLS.profile)).toBe(true);
    expect(isAuthRequiredUrl(`${APP_ROUTE_URLS.profile}?tab=security`)).toBe(true);
    expect(isAuthRequiredUrl('/dashboard')).toBe(false);
    expect(isAuthRequiredUrl('/')).toBe(false);
  });
});
