import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import privacyTranslations from '../../../../../assets/i18n/pages/info/privacy/pt-BR.json';
import { environment } from '../../../../../environments/environment';
import { PrivacyPageComponent } from './privacy-page.component';

describe('PrivacyPageComponent', () => {
  let fixture: ComponentFixture<PrivacyPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrivacyPageComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        ...privacyTranslations.ui,
        backToDashboard: 'Voltar ao Dashboard',
        seeTermsCta: 'Ler Termos de Uso',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(PrivacyPageComponent);
    await fixture.whenStable();
  });

  // Cenário: Usuário acessa a página de Política de Privacidade pelo rodapé.
  // Objetivo: Garantir que o contato configurado esteja logo após o resumo e tenha um nome acessível.
  it('should show the configured support email immediately after the summary', () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    const contact = hostEl.querySelector(
      '[data-section-id="summary"] + [data-section-id="contact"]',
    );
    const supportLink = contact?.querySelector<HTMLAnchorElement>(
      '[data-testid="privacy-support-email"]',
    );

    // Assert
    expect(contact?.textContent).toContain(privacyTranslations.ui.privacySecContactTitle);
    expect(contact?.textContent).toContain(privacyTranslations.ui.privacySecContactBody);
    expect(supportLink?.getAttribute('href')).toBe(`mailto:${environment.supportEmail}`);
    expect(supportLink?.textContent).toContain(environment.supportEmail);
    expect(supportLink?.getAttribute('aria-label')).toBe(
      `${privacyTranslations.ui.privacySecContactEmailCta}: ${environment.supportEmail}`,
    );
  });

  // Cenário: Usuário consulta como as respostas são salvas e o que acontece ao revogar um link.
  // Objetivo: Garantir que as orientações reais do dicionário estejam nas seções correspondentes.
  it('should explain cloud saving, active links, and revocation in the relevant sections', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(hostEl.querySelector('h1')?.textContent).toContain(
      privacyTranslations.ui.privacyPageTitle,
    );
    const modes = hostEl.querySelector('[data-section-id="modes"]')?.textContent;
    expect(modes).toContain(privacyTranslations.ui.privacySecModesItemLocal);
    expect(modes).toContain(privacyTranslations.ui.privacySecModesItemCloud);
    expect(modes).toContain(privacyTranslations.ui.privacySecModesItemShare);
    expect(hostEl.querySelector('[data-section-id="control"]')?.textContent).toContain(
      privacyTranslations.ui.privacySecControlItemShare,
    );
  });

  // Cenário: Usuário quer voltar ao início ou consultar outra página de informação.
  // Objetivo: Preservar os destinos dos links de navegação.
  it('should keep the dashboard, terms, and help links', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="privacy-back-dashboard"]')
        ?.getAttribute('href'),
    ).toBe('/dashboard');
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="privacy-to-terms"]')
        ?.getAttribute('href'),
    ).toBe('/terms');
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="privacy-to-help"]')
        ?.getAttribute('href'),
    ).toBe('/help');
  });

  // Cenário: Usuário abre a Política de Privacidade e quer saber se o texto mudou.
  // Objetivo: Garantir que a data de última atualização apareça no cabeçalho, sem número de versão.
  it('should show the last updated date in the header', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    const lastUpdated = hostEl.querySelector(
      '.info-page__header [data-testid="privacy-last-updated"]',
    );

    expect(lastUpdated?.textContent?.trim()).toBe(privacyTranslations.ui.privacyLastUpdated);
  });

  // Cenário: Usuário consulta quais dados são guardados.
  // Objetivo: Garantir que o registro do aceite dos Termos seja um item próprio da lista de dados guardados.
  it('should list the terms acceptance record in the collected data section', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    const items = Array.from(
      hostEl.querySelectorAll('[data-section-id="collect"] .info-page__card-list-item'),
    ).map((item) => item.textContent?.trim());

    expect(items).toHaveLength(6);
    expect(items[1]).toBe(privacyTranslations.ui.privacySecCollectItemTermsRecord);
  });
});
