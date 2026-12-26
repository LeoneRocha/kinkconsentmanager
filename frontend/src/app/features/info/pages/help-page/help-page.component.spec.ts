import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../../../environments/environment';
import { AccessibilityService } from '../../../../core/services';
import { HelpPageComponent } from './help-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('HelpPageComponent', () => {
  let fixture: ComponentFixture<HelpPageComponent>;

  beforeEach(async () => {
    document.documentElement.classList.remove('app-read-aloud-icons');

    await TestBed.configureTestingModule({
      imports: [HelpPageComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        backToDashboard: 'Voltar ao Dashboard',
        helpPageTitle: 'Central de Ajuda',
        helpPageSubtitle: 'Respostas rápidas para preencher e salvar seu checklist.',
        helpSeePrivacyCta: 'Ler Política de Privacidade',
        seeTermsCta: 'Ler Termos de Uso',
        helpSecFillTitle: 'Preenchimento e salvamento',
        helpSecFillBody: 'Salva no aparelho ou na conta.',
        helpSecAccountTitle: 'Cadastro on-line',
        helpSecAccountBody: 'Permite acessar de qualquer lugar.',
        helpSecSocialTitle: 'Entrar com Google ou Microsoft',
        helpSecSocialBody: 'Use o botão do provedor na tela de entrada.',
        helpSecRecoveryTitle: 'Ativação e recuperação',
        helpSecRecoveryBody: 'Use seu e-mail para ativar ou recuperar senha.',
        helpSecProfileTitle: 'Preencher o perfil',
        helpSecProfileBody: 'Abra o perfil e salve.',
        helpSecShareTitle: 'Compartilhar e baixar',
        helpSecShareBody: 'Gere links ou baixe o resumo.',
        helpSecDeleteTitle: 'Apagar a conta',
        helpSecDeleteBody: 'Use a segurança da conta no perfil.',
        helpSecA11yTitle: 'Acessibilidade e idioma',
        helpSecA11yBody: 'Alterne temas e leitura em voz alta.',
        helpSecContactTitle: '9. Contato e suporte',
        helpSecContactBody: 'Fale com nossa equipe pelo formulário ou e-mail abaixo.',
        helpSecContactEmailCta: 'Enviar e-mail para o suporte',
        helpSecContactFormCta: 'Não encontrou o que procurava? Fale conosco',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(HelpPageComponent);
    await fixture.whenStable();
  });

  // Cenário: Usuário acessa a página de Ajuda pelo rodapé.
  // Objetivo: Garantir exibição dos 8 blocos de ajuda e do cartão de contato, seção de contato com e-mail de suporte e links de navegação.
  it('should render help title, all sections, support email contact, and navigation links', () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    const supportLink = hostEl.querySelector<HTMLAnchorElement>(
      '[data-testid="help-support-email"]',
    );
    const contactFormLink = hostEl.querySelector<HTMLAnchorElement>(
      '[data-testid="help-contact-form"]',
    );

    // Assert
    expect(hostEl.textContent).toContain('Central de Ajuda');
    expect(hostEl.querySelectorAll('.info-page__card')).toHaveLength(9);
    expect(
      Array.from(hostEl.querySelectorAll('.info-page__card')).map((card) =>
        card.getAttribute('data-section-id'),
      ),
    ).toEqual([
      'fill',
      'account',
      'social',
      'recovery',
      'profile',
      'share',
      'delete',
      'a11y',
      'contact',
    ]);
    expect(hostEl.querySelector('[data-testid="help-read-header"]')).toBeNull();

    TestBed.inject(AccessibilityService).toggleReadAloudIcons();
    fixture.detectChanges();
    expect(hostEl.querySelector('[data-testid="help-read-header"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="help-read-fill"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="help-read-social"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="help-read-profile"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="help-read-delete"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="help-read-contact"]')).not.toBeNull();
    expect(supportLink?.getAttribute('href')).toBe(`mailto:${environment.supportEmail}`);
    expect(supportLink?.textContent).toContain(environment.supportEmail);
    expect(contactFormLink?.getAttribute('href')).toBe('/contact');
    expect(contactFormLink?.textContent).toContain('Fale conosco');
    expect(fixture.componentInstance['speechForContact']()).toContain(
      'Não encontrou o que procurava? Fale conosco',
    );
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="help-back-dashboard"]')
        ?.getAttribute('href'),
    ).toBe('/dashboard');
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="help-to-terms"]')
        ?.getAttribute('href'),
    ).toBe('/terms');
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="help-to-privacy"]')
        ?.getAttribute('href'),
    ).toBe('/privacy');
  });
});
