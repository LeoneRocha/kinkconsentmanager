import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { MascotEasterEggService } from '../../../../core/services';
import { APP_ROUTE_URLS } from '../../../../core/routes';
import aboutTranslations from '../../../../../assets/i18n/pages/info/about/pt-BR.json';
import { AboutPageComponent } from './about-page.component';

describe('AboutPageComponent', () => {
  let fixture: ComponentFixture<AboutPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AboutPageComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        ...aboutTranslations.ui,
        backToDashboard: 'Voltar ao Dashboard',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(AboutPageComponent);
    await fixture.whenStable();
  });

  it('should render mission, tools, practice, and closing copy', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('[data-testid="about-page"]')).not.toBeNull();
    expect(hostEl.querySelector('h1')?.textContent).toContain(aboutTranslations.ui.aboutPageTitle);
    expect(hostEl.querySelector('[data-section-id="mission"]')?.textContent).toContain(
      aboutTranslations.ui.aboutMissionBody,
    );
    expect(hostEl.querySelector('[data-section-id="tools"]')?.textContent).toContain(
      aboutTranslations.ui.aboutToolsBody,
    );
    expect(hostEl.querySelector('[data-section-id="practice"]')?.textContent).toContain(
      aboutTranslations.ui.aboutPracticeBody,
    );
    expect(hostEl.querySelector('[data-section-id="closing"]')?.textContent).toContain(
      aboutTranslations.ui.aboutClosing,
    );
  });

  it('should keep dashboard, landing, privacy, and help links', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="about-back-dashboard"]')
        ?.getAttribute('href'),
    ).toBe(APP_ROUTE_URLS.dashboard);
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="about-to-landing"]')
        ?.getAttribute('href'),
    ).toBe(APP_ROUTE_URLS.landing);
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="about-to-privacy"]')
        ?.getAttribute('href'),
    ).toBe(APP_ROUTE_URLS.privacy);
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="about-to-help"]')
        ?.getAttribute('href'),
    ).toBe(APP_ROUTE_URLS.help);
  });

  describe('mascot trigger', () => {
    const triggerSelector = '[data-testid="about-mascot-trigger"]';
    let open: jest.SpyInstance;

    beforeEach(() => {
      open = jest.spyOn(TestBed.inject(MascotEasterEggService), 'open').mockImplementation();
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    // Cenário: ícone do cabeçalho como gatilho do mascote.
    // Objetivo: botão sem navegação, com aria-label e title i18n.
    it('should render a non-navigating icon button with an i18n aria-label', () => {
      const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        triggerSelector,
      );

      expect(button?.tagName).toBe('BUTTON');
      expect(button?.getAttribute('type')).toBe('button');
      expect(button?.getAttribute('aria-label')).toBe(aboutTranslations.ui.aboutMeetMascotCta);
      expect(button?.getAttribute('title')).toBe(aboutTranslations.ui.aboutMeetMascotCta);
      expect(button?.getAttribute('href')).toBeNull();
      expect(button?.classList).toContain('info-page__icon');
      expect(button?.closest('.info-page__header')).not.toBeNull();
      expect((fixture.nativeElement as HTMLElement).querySelector('.info-page__mascot')).toBeNull();
    });

    // Cenário: clique anima o ícone e abre só ao fim da animação.
    // Objetivo: open chamado uma vez após animationend; cliques repetidos ignorados.
    it('should animate on click, ignore repeated clicks and open on animationend', () => {
      const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        triggerSelector,
      ) as HTMLButtonElement;

      button.click();
      button.click();
      fixture.detectChanges();

      expect(button.classList).toContain('info-page__icon--animating');
      expect(open).not.toHaveBeenCalled();

      button.dispatchEvent(new Event('animationend'));
      fixture.detectChanges();

      expect(open).toHaveBeenCalledTimes(1);
      expect(open).toHaveBeenCalledWith(button);
      expect(button.classList).not.toContain('info-page__icon--animating');
    });

    // Cenário: animationend nunca dispara.
    // Objetivo: o timeout de fallback abre o mascote.
    it('should open through the fallback timer when animationend never fires', () => {
      const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        triggerSelector,
      ) as HTMLButtonElement;

      button.click();
      jest.advanceTimersByTime(800);

      expect(open).toHaveBeenCalledTimes(1);
    });

    // Cenário: prefers-reduced-motion ativo.
    // Objetivo: abre imediatamente, sem animar.
    it('should open immediately when reduced motion is preferred', () => {
      jest.spyOn(window, 'matchMedia').mockReturnValueOnce({ matches: true } as MediaQueryList);
      const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        triggerSelector,
      ) as HTMLButtonElement;

      button.click();

      expect(open).toHaveBeenCalledTimes(1);
      expect(button.classList).not.toContain('info-page__icon--animating');
    });

    // Cenário: usuário clica no título "Sobre o Kink Consent Manager".
    // Objetivo: o mascote abre direto, sem gatilho de foco associado.
    it('should open the mascot when the page title is clicked', () => {
      const title = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
        '[data-testid="about-title"]',
      ) as HTMLElement;

      title.click();

      expect(open).toHaveBeenCalledTimes(1);
      expect(open).toHaveBeenCalledWith(null);
    });

    // Cenário: título clicado enquanto o ícone ainda anima.
    // Objetivo: não abre duas vezes.
    it('should ignore title clicks while the icon animation runs', () => {
      jest.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList);
      const root = fixture.nativeElement as HTMLElement;
      const button = root.querySelector<HTMLButtonElement>(triggerSelector) as HTMLButtonElement;
      const title = root.querySelector<HTMLElement>('[data-testid="about-title"]') as HTMLElement;

      button.click();
      title.click();

      expect(open).not.toHaveBeenCalled();
    });
  });
});
