import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthService, ChecklistSessionService } from '../../../../core/services';
import { HeaderUserMenuComponent } from './header-user-menu.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('HeaderUserMenuComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderUserMenuComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();
    clearBrowserStorage();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        authUserMenuLabel: 'Conta do usuário',
        authLogoutButton: 'Sair da conta',
        authLogoutSuccess: 'Sessão encerrada com sucesso.',
        navProfile: 'Perfil',
      },
    });
  });

  afterEach(() => {
    clearBrowserStorage();
  });

  it('should stay hidden when user is not authenticated', async () => {
    const fixture = TestBed.createComponent(HeaderUserMenuComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[data-testid="header-user-btn"]')).toBeNull();
  });

  it('should render themed user icon when authenticated and sign out cleanly', async () => {
    const authService = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const httpTesting = TestBed.inject(HttpTestingController);

    authService.login({ loginOrEmail: 'carlos.m', password: 'Strong@123' }).subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: {
          id: 7,
          login: 'carlos.m',
          isActive: true,
          createdAt: '2026-11-26T00:00:00Z',
        },
        accessToken: 'jwt-access-token',
        expiresAtUtc: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    });

    const fixture = TestBed.createComponent(HeaderUserMenuComponent);

    let toggled = 0;
    let closedCount = 0;
    fixture.componentInstance.toggleRequested.subscribe(() => toggled++);
    fixture.componentInstance.closed.subscribe(() => closedCount++);

    fixture.detectChanges();
    await fixture.whenStable();

    const profileReq = httpTesting.expectOne('/api/v1/profile');
    profileReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 1,
        displayName: 'Carlos Nick',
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
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const btn = el.querySelector<HTMLButtonElement>('[data-testid="header-user-btn"]');
    expect(btn).not.toBeNull();
    expect(btn?.querySelector('i.fa-user.app-shell__user-icon')).not.toBeNull();

    btn?.click();
    expect(toggled).toBe(1);

    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const menu = el.querySelector('.app-shell__popover--user-menu');
    expect(menu?.textContent).toContain('Carlos Nick');
    expect(menu?.textContent).not.toContain('@carlos.m');
    expect(menu?.textContent).not.toContain('carlos@exemplo.com');
    expect(el.querySelector('[data-testid="header-user-profile"]')).not.toBeNull();
    expect(menu?.textContent).toContain('Perfil');

    el.querySelector<HTMLButtonElement>('[data-testid="header-user-logout"]')?.click();
    expect(closedCount).toBe(1);

    const req = httpTesting.expectOne('/api/v1/auth/logout');
    req.flush({ isSuccess: true, data: true });

    fixture.detectChanges();
    await fixture.whenStable();

    expect(authService.user()).toBeNull();
    expect(el.querySelector('[data-testid="header-user-btn"]')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/'], { replaceUrl: true });
    httpTesting.verify();
  });

  // Cenário: o menu é destruído antes de o servidor responder à saída.
  // Objetivo: os caches da sessão são limpos mesmo assim, sem forçar navegação.
  it('should clear the session caches when destroyed before the logout response', () => {
    // Arrange
    const httpTesting = TestBed.inject(HttpTestingController);
    const clear = jest.spyOn(TestBed.inject(ChecklistSessionService), 'clearSessionCaches');
    const navigateSpy = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.inject(AuthService)
      .login({ loginOrEmail: 'carlos.m', password: 'Strong@123' })
      .subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: { id: 7, login: 'carlos.m', isActive: true, createdAt: '2026-11-26T00:00:00Z' },
        accessToken: 'jwt-access-token',
        expiresAtUtc: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    });
    const fixture = TestBed.createComponent(HeaderUserMenuComponent);
    fixture.componentInstance['onLogout']();
    fixture.destroy();

    // Act
    httpTesting.expectOne('/api/v1/auth/logout').flush({ isSuccess: true, data: true });

    // Assert
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigateSpy).not.toHaveBeenCalled();
  });
});
