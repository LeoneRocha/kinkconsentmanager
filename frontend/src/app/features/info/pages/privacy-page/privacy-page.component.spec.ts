import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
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
        backToDashboard: 'Voltar ao Dashboard',
        privacyPageTitle: 'Política de Privacidade',
        privacyPageSubtitle:
          'Tratamos seus dados privados como gostaríamos que tratassem os nossos.',
        privacySeeHelpCta: 'Ir para Central de Ajuda',
        privacySecModesTitle: 'No aparelho ou on-line',
        privacySecModesBody: 'Você escolhe como salvar seus dados.',
        privacySecCollectTitle: 'O que guardamos',
        privacySecCollectBody: 'Apenas o mínimo necessário para sua conta.',
        privacySecNotCollectTitle: 'O que não fazemos (18+)',
        privacySecNotCollectBody: 'Proibido para menores e nunca vendemos seus dados.',
        privacySecSecurityTitle: 'Proteção e criptografia',
        privacySecSecurityBody: 'Navegação segura e informações protegidas.',
        privacySecControlTitle: 'Seu controle',
        privacySecControlBody: 'Baixe ou revogue links quando quiser.',
        privacySecLegalTitle: 'Pedidos legais e contato',
        privacySecLegalBody: 'Apenas por ordem judicial e respeito à LGPD.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(PrivacyPageComponent);
    await fixture.whenStable();
  });

  // Cenário: Usuário acessa a página de Política de Privacidade pelo rodapé.
  // Objetivo: Garantir exibição do lema, dos 6 blocos de privacidade e links para Painel Inicial e Ajuda.
  it('should render privacy title, motto, all sections, and navigation links', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(hostEl.textContent).toContain('Política de Privacidade');
    expect(hostEl.textContent).toContain(
      'Tratamos seus dados privados como gostaríamos que tratassem os nossos.',
    );
    expect(hostEl.querySelectorAll('.info-page__card')).toHaveLength(6);
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="privacy-back-dashboard"]')
        ?.getAttribute('href'),
    ).toBe('/dashboard');
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="privacy-to-help"]')
        ?.getAttribute('href'),
    ).toBe('/help');
  });
});
