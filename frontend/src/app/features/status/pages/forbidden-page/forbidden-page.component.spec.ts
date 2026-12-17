import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import statusTranslations from '../../../../../assets/i18n/pages/status/pt-BR.json';
import { APP_ROUTE_URLS } from '../../../../core/routes';
import { ForbiddenPageComponent } from './forbidden-page.component';

describe('ForbiddenPageComponent', () => {
  let fixture: ComponentFixture<ForbiddenPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForbiddenPageComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', { ui: statusTranslations.ui });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(ForbiddenPageComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: renderização da página 403.
  // Objetivo: exibe título, mensagem, dica e o mascote na pose "proibido".
  it('should render the translated copy and the forbidden mascot', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(hostEl.querySelector('[data-testid="forbidden-title"]')?.textContent).toContain(
      statusTranslations.ui.statusForbiddenTitle,
    );
    expect(hostEl.querySelector('[data-testid="forbidden-message"]')?.textContent).toContain(
      statusTranslations.ui.statusForbiddenMessage,
    );
    expect(hostEl.querySelector('[data-testid="forbidden-quip"]')?.textContent).toContain(
      statusTranslations.ui.statusForbiddenQuip,
    );
    expect(hostEl.querySelector('[data-testid="app-mascot"]')?.getAttribute('data-pose')).toBe(
      'forbidden',
    );
  });

  // Cenário: CTA da página 403.
  // Objetivo: aponta para a home com o texto traduzido.
  it('should link the call to action to the home route', () => {
    const cta = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '[data-testid="forbidden-cta"]',
    );

    expect(cta?.getAttribute('href')).toBe(APP_ROUTE_URLS.landing);
    expect(cta?.textContent).toContain(statusTranslations.ui.statusForbiddenCta);
  });

  // Cenário: abertura da página.
  // Objetivo: mover o foco para o h1 (tabindex -1), pois o shell não foca o conteúdo ao rotear.
  it('should move focus to the page title on open', () => {
    const title = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '[data-testid="forbidden-title"]',
    );

    expect(title?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(title);
  });

  // Cenário: 403 com destino de suporte existente.
  // Objetivo: oferecer o link de suporte para a rota de sugestões e reportes.
  it('should offer a support link to the feedback route', () => {
    const support = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '[data-testid="forbidden-support"]',
    );

    expect(support?.getAttribute('href')).toBe(APP_ROUTE_URLS.supportFeedback);
    expect(support?.textContent).toContain(statusTranslations.ui.statusSupportCta);
  });
});
