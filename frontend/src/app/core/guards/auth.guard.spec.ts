import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { APP_ROUTE_COMMANDS, APP_ROUTE_URLS } from '../routes';
import { AuthService } from '../services';
import { isAuthRequiredUrl } from './auth-required-routes';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  let auth: { isAuthenticated: jest.Mock };
  let router: Router;

  beforeEach(() => {
    auth = { isAuthenticated: jest.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
      ],
    });

    router = TestBed.inject(Router);
  });

  // Cenário: Sessão válida ao acessar rota protegida.
  // Objetivo: Permitir a navegação sem redirecionar.
  it('should allow activation when the user is authenticated', () => {
    auth.isAuthenticated.mockReturnValue(true);

    const result = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

    expect(result).toBe(true);
  });

  // Cenário: Acesso a rota protegida sem sessão.
  // Objetivo: Redirecionar para `/signin`.
  it('should redirect to signin when the user is not authenticated', () => {
    auth.isAuthenticated.mockReturnValue(false);

    const result = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe(
      router.serializeUrl(router.createUrlTree(APP_ROUTE_COMMANDS.signin)),
    );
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
