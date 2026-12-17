import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import statusTranslations from '../../../../../assets/i18n/pages/status/pt-BR.json';
import { APP_ROUTE_URLS } from '../../../../core/routes';
import { NotFoundPageComponent } from './not-found-page.component';

describe('NotFoundPageComponent', () => {
  let fixture: ComponentFixture<NotFoundPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotFoundPageComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', { ui: statusTranslations.ui });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(NotFoundPageComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: renderização da página 404.
  // Objetivo: exibe título, mensagem, dica e o mascote na pose "perdido".
  it('should render the translated copy and the lost mascot', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(hostEl.querySelector('[data-testid="not-found-title"]')?.textContent).toContain(
      statusTranslations.ui.statusNotFoundTitle,
    );
    expect(hostEl.querySelector('[data-testid="not-found-message"]')?.textContent).toContain(
      statusTranslations.ui.statusNotFoundMessage,
    );
    expect(hostEl.querySelector('[data-testid="not-found-quip"]')?.textContent).toContain(
      statusTranslations.ui.statusNotFoundQuip,
    );
    expect(hostEl.querySelector('[data-testid="app-mascot"]')?.getAttribute('data-pose')).toBe(
      'lost',
    );
  });

  // Cenário: CTA da página 404.
  // Objetivo: aponta para a home com o texto traduzido.
  it('should link the call to action to the home route', () => {
    const cta = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '[data-testid="not-found-cta"]',
    );

    expect(cta?.getAttribute('href')).toBe(APP_ROUTE_URLS.landing);
    expect(cta?.textContent).toContain(statusTranslations.ui.statusNotFoundCta);
  });

  // Cenário: abertura da página.
  // Objetivo: mover o foco para o h1 (tabindex -1), pois o shell não foca o conteúdo ao rotear.
  it('should move focus to the page title on open', () => {
    const title = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '[data-testid="not-found-title"]',
    );

    expect(title?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(title);
  });
});
