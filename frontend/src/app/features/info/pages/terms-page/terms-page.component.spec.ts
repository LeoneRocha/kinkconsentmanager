import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../../../environments/environment';
import { TermsPageComponent } from './terms-page.component';

describe('TermsPageComponent', () => {
  let fixture: ComponentFixture<TermsPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TermsPageComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        backToDashboard: 'Voltar ao Dashboard',
        privacySeeHelpCta: 'Ir para Central de Ajuda',
        helpSeePrivacyCta: 'Ler Política de Privacidade',
        termsPageTitle: 'Termos de Uso',
        termsPageSubtitle: 'Regras claras para o uso seguro e consensual da plataforma.',
        termsSummaryTitle: 'Resumo rápido',
        termsSummaryBody: 'Ferramenta para maiores de 18 anos focada em comunicação consensual.',
        termsSecEligibilityTitle: '1. Aceitação e elegibilidade (18+)',
        termsSecEligibilityBody: 'Condições de acesso.',
        termsSecEligibilityItemAcceptance: 'Aceitação dos termos.',
        termsSecEligibilityItemAge: 'Somente maiores de 18 anos.',
        termsSecEligibilityItemCapacity: 'Capacidade legal.',
        termsSecServiceTitle: '2. Natureza do serviço e consentimento',
        termsSecServiceBody: 'Finalidade da ferramenta.',
        termsSecServiceItemPurpose: 'Organização de limites e preferências.',
        termsSecServiceItemNotAdvice: 'Não substitui aconselhamento jurídico ou médico.',
        termsSecServiceItemConsent: 'Consentimento contínuo e revogável.',
        termsSecAccountTitle: '3. Contas e segurança',
        termsSecAccountBody: 'Uso opcional de conta.',
        termsSecAccountItemOptional: 'Checklist funciona sem conta.',
        termsSecAccountItemSecurity: 'Guarda das credenciais.',
        termsSecAccountItemNickname: 'Uso de apelido distinto.',
        termsSecConductTitle: '4. Uso aceitável',
        termsSecConductBody: 'Condutas proibidas.',
        termsSecConductItemMinors: 'Tolerância zero para menores.',
        termsSecConductItemPrivacy: 'Sem compartilhamento sem consentimento.',
        termsSecConductItemAbuse: 'Sem ataques ou automação abusiva.',
        termsSecConductItemIllegal: 'Sem atividades ilegais.',
        termsSecContentTitle: '5. Seu conteúdo e propriedade intelectual',
        termsSecContentBody: 'Direitos sobre o conteúdo.',
        termsSecContentItemOwnership: 'Você é dono do seu conteúdo.',
        termsSecContentItemSharing: 'Controle dos links compartilhados.',
        termsSecContentItemIp: 'Propriedade intelectual da plataforma.',
        termsSecAvailabilityTitle: '6. Disponibilidade e encerramento',
        termsSecAvailabilityBody: 'Continuidade do serviço.',
        termsSecAvailabilityItemAsIs: 'Serviço fornecido conforme disponibilidade.',
        termsSecAvailabilityItemUserTermination: 'Encerramento a qualquer momento.',
        termsSecAvailabilityItemEnforcement: 'Suspensão por violação.',
        termsSecLiabilityTitle: '7. Isenção e responsabilidade',
        termsSecLiabilityBody: 'Limites de responsabilidade.',
        termsSecLiabilityItemWarranties: 'Isenção de garantias.',
        termsSecLiabilityItemResponsibility: 'Responsabilidade nas práticas reais.',
        termsSecChangesTitle: '8. Alterações dos termos',
        termsSecChangesBody: 'Atualizações periódicas com aviso.',
        termsSecContactTitle: '9. Contato e suporte',
        termsSecContactBody: 'Fale com nossa equipe pelo e-mail abaixo.',
        termsSecContactEmailCta: 'Entrar em contato por e-mail',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(TermsPageComponent);
    await fixture.whenStable();
  });

  // Cenário: Usuário acessa a página de Termos de Uso pelo rodapé.
  // Objetivo: Garantir exibição do título, resumo, todas as seções, contato por e-mail de suporte e links de navegação.
  it('should render terms title, summary, all sections, support email, and navigation links', () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    const supportLink = hostEl.querySelector<HTMLAnchorElement>(
      '[data-testid="terms-support-email"]',
    );

    // Assert
    expect(hostEl.textContent).toContain('Termos de Uso');
    expect(hostEl.querySelectorAll('.info-page__card')).toHaveLength(10);
    expect(hostEl.querySelectorAll('.info-page__card-list-item').length).toBeGreaterThan(0);
    expect(supportLink?.getAttribute('href')).toBe(`mailto:${environment.supportEmail}`);
    expect(supportLink?.textContent).toContain(environment.supportEmail);
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="terms-back-dashboard"]')
        ?.getAttribute('href'),
    ).toBe('/dashboard');
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="terms-to-help"]')
        ?.getAttribute('href'),
    ).toBe('/help');
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="terms-to-privacy"]')
        ?.getAttribute('href'),
    ).toBe('/privacy');
  });
});
