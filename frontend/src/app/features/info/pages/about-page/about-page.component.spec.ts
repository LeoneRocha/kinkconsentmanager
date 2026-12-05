import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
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
    expect(hostEl.querySelector('h1')?.textContent).toContain(
      aboutTranslations.ui.aboutPageTitle,
    );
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
});
