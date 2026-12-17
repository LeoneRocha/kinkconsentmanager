import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, UrlTree } from '@angular/router';
import { AppRole } from '../models';
import { APP_ROUTE_URLS } from '../routes';
import { AuthService } from '../services';
import { roleGuard } from './role.guard';

describe('roleGuard', () => {
  let auth: {
    isAuthenticated: jest.Mock;
    waitForSessionReady: jest.Mock;
    hasAnyRole: jest.Mock;
  };
  let router: Router;

  const run = (roles?: readonly AppRole[], url = '/editor'): Promise<unknown> =>
    TestBed.runInInjectionContext(
      () =>
        roleGuard(
          { data: { roles } } as unknown as ActivatedRouteSnapshot,
          {
            url,
          } as never,
        ) as Promise<unknown>,
    );

  beforeEach(() => {
    auth = {
      isAuthenticated: jest.fn(),
      waitForSessionReady: jest.fn().mockResolvedValue(true),
      hasAnyRole: jest.fn(),
    };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: visitante sem sessão em rota restrita por papel.
  // Objetivo: redireciona ao signin preservando a URL em `returnUrl`.
  it('should redirect to signin with returnUrl when not authenticated', async () => {
    auth.isAuthenticated.mockReturnValue(false);

    const result = await run(['editor'], '/editor/page');

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe(
      `${APP_ROUTE_URLS.signin}?returnUrl=%2Feditor%2Fpage`,
    );
  });

  // Cenário: usuário autenticado sem o papel exigido.
  // Objetivo: redireciona para /forbidden.
  it('should redirect to forbidden when the user lacks the required role', async () => {
    auth.isAuthenticated.mockReturnValue(true);
    auth.hasAnyRole.mockReturnValue(false);

    const result = await run(['admin']);

    expect(auth.hasAnyRole).toHaveBeenCalledWith('admin');
    expect(router.serializeUrl(result as UrlTree)).toBe(APP_ROUTE_URLS.forbidden);
  });

  // Cenário: usuário autenticado com o papel exigido.
  // Objetivo: libera a ativação.
  it('should allow activation when the user has a required role', async () => {
    auth.isAuthenticated.mockReturnValue(true);
    auth.hasAnyRole.mockReturnValue(true);

    expect(await run(['editor', 'admin'])).toBe(true);
  });

  // Cenário: rota sem `data.roles`.
  // Objetivo: sem papéis exigidos nada autoriza, então cai em /forbidden.
  it('should forbid when the route declares no roles', async () => {
    auth.isAuthenticated.mockReturnValue(true);
    auth.hasAnyRole.mockReturnValue(false);

    const result = await run(undefined);

    expect(router.serializeUrl(result as UrlTree)).toBe(APP_ROUTE_URLS.forbidden);
  });
});
