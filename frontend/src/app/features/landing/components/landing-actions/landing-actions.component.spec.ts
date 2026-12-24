import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { APP_ROUTE_URLS } from '../../../../core/routes';
import { AuthService } from '../../../../core/services';
import { LandingActionsComponent, landingActionKeys } from './landing-actions.component';

describe('LandingActionsComponent', () => {
  let fixture: ComponentFixture<LandingActionsComponent>;

  async function render(isAuthenticated: boolean): Promise<HTMLAnchorElement[]> {
    TestBed.configureTestingModule({
      imports: [LandingActionsComponent],
      providers: [provideHttpClient(), provideRouter([]), provideTranslateService()],
    });
    jest.spyOn(TestBed.inject(AuthService), 'isAuthenticated').mockReturnValue(isAuthenticated);
    fixture = TestBed.createComponent(LandingActionsComponent);
    fixture.componentRef.setInput('testIdPrefix', 'landing-cta');
    await fixture.whenStable();
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('a'));
  }

  afterEach(() => jest.restoreAllMocks());

  // Cenário: visitante na landing.
  // Objetivo: ordem [iniciar (principal), painel, entrar], cada um na sua rota e com a classe do seu papel.
  it('should render checklist, dashboard and sign-in in order for a visitor', async () => {
    // Act
    const links = await render(false);

    // Assert
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      APP_ROUTE_URLS.checklist,
      APP_ROUTE_URLS.dashboard,
      APP_ROUTE_URLS.signin,
    ]);
    expect(links.map((link) => link.getAttribute('data-testid'))).toEqual([
      'landing-cta-checklist',
      'landing-cta-dashboard',
      'landing-cta-signin',
    ]);
    expect(links.map((link) => link.classList.contains('landing-btn--primary'))).toEqual([
      true,
      false,
      false,
    ]);
    expect(links[1].classList).toContain('landing-btn--ghost');
  });

  // Cenário: pessoa logada.
  // Objetivo: "Entrar" some e a leitura em voz alta segue os mesmos botões.
  it('should hide sign-in when authenticated', async () => {
    // Act
    const links = await render(true);

    // Assert
    expect(links).toHaveLength(2);
    expect(landingActionKeys(true)).toEqual(['landingCtaChecklist', 'landingCtaDashboard']);
    expect(landingActionKeys(false)).toContain('landingCtaSignIn');
  });
});
