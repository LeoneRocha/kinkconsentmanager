import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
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
        backToDashboard: 'Voltar ao Dashboard',
        privacyPageTitle: 'Política de Privacidade',
        privacyPageSubtitle:
          'Tratamos seus dados privados como gostaríamos que tratassem os nossos.',
        privacySeeHelpCta: 'Ir para Central de Ajuda',
        seeTermsCta: 'Ler Termos de Uso',
        privacySummaryTitle: 'Resumo rápido',
        privacySummaryBody: 'Coletamos apenas o mínimo indispensável.',
        privacySecModesTitle: '1. Uso no aparelho ou on-line',
        privacySecModesBody: 'Você escolhe como salvar seus dados.',
        privacySecModesItemLocal: 'Modo local sem conta.',
        privacySecModesItemCloud: 'Conta on-line opcional.',
        privacySecModesItemShare: 'Link compartilhado opcional.',
        privacySecCollectTitle: '2. O que coletamos',
        privacySecCollectBody: 'Apenas o mínimo necessário para sua conta.',
        privacySecCollectItemAccount: 'Dados de conta opcionais.',
        privacySecCollectItemContent: 'Conteúdo criado por você.',
        privacySecCollectItemTechnical: 'Dados técnicos básicos.',
        privacySecCollectItemSupport: 'Mensagens de suporte.',
        privacySecSensitiveTitle: '3. Dados sensíveis',
        privacySecSensitiveBody: 'Tratados apenas com consentimento explícito.',
        privacySecNotCollectTitle: '4. Maiores de 18 anos e o que não fazemos',
        privacySecNotCollectBody: 'Compromissos de privacidade.',
        privacySecNotCollectItemAge: 'Somente maiores de 18 anos.',
        privacySecNotCollectItemNoSale: 'Zero venda de dados.',
        privacySecNotCollectItemNoAds: 'Sem anúncios nem rastreamento.',
        privacySecNotCollectItemNoAi: 'Sem treino de IA.',
        privacySecNotCollectItemNoProfiling: 'Sem leitura do conteúdo privado.',
        privacySecUsageTitle: '5. Como usamos suas informações',
        privacySecUsageBody: 'Apenas para finalidades legítimas.',
        privacySecUsageItemService: 'Operar o serviço.',
        privacySecUsageItemAuth: 'Autenticação e comunicações.',
        privacySecUsageItemSecurity: 'Segurança e prevenção de abuso.',
        privacySecUsageItemImprovement: 'Estabilidade e melhoria.',
        privacySecSharingTitle: '6. Compartilhamento e provedores',
        privacySecSharingBody: 'Sem fins comerciais.',
        privacySecSharingItemProviders: 'Infraestrutura essencial.',
        privacySecSharingItemPartners: 'E-mail oculto ao compartilhar.',
        privacySecSharingItemTransitions: 'Aviso prévio em transições.',
        privacySecSecurityTitle: '7. Segurança e proteção',
        privacySecSecurityBody: 'Navegação segura e informações protegidas.',
        privacySecSecurityItemTransit: 'HTTPS/TLS em trânsito.',
        privacySecSecurityItemEncryption: 'Criptografia em repouso.',
        privacySecSecurityItemPasswords: 'Hash irreversível de senha.',
        privacySecSecurityItemSessions: 'Expiração automática.',
        privacySecSecurityItemBreach: 'Transparência em incidentes.',
        privacySecCookiesTitle: '8. Cookies e armazenamento local',
        privacySecCookiesBody: 'Apenas essenciais.',
        privacySecControlTitle: '9. Retenção e seu controle',
        privacySecControlBody: 'Baixe ou revogue links quando quiser.',
        privacySecControlItemLocal: 'Dados locais no aparelho.',
        privacySecControlItemCloud: 'Checklist na nuvem opcional.',
        privacySecControlItemShare: 'Revogação imediata de links.',
        privacySecControlItemLogs: 'Logs descartados periodicamente.',
        privacySecControlItemExport: 'Portabilidade completa.',
        privacySecLegalTitle: '10. Seus direitos e pedidos legais',
        privacySecLegalBody: 'Apenas por ordem judicial e respeito à LGPD.',
        privacySecLegalItemRights: 'Direitos de acesso e exclusão.',
        privacySecLegalItemTransfers: 'Salvaguardas internacionais.',
        privacySecLegalItemRequests: 'Ordem judicial obrigatória.',
        privacySecLegalItemChanges: 'Aviso sobre mudanças.',
        privacySecContactTitle: '11. Contato e suporte',
        privacySecContactBody: 'Fale com nossa equipe pelo e-mail abaixo.',
        privacySecContactEmailCta: 'Entrar em contato por e-mail',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(PrivacyPageComponent);
    await fixture.whenStable();
  });

  // Cenário: Usuário acessa a página de Política de Privacidade pelo rodapé.
  // Objetivo: Garantir exibição do lema, resumo, todas as seções detalhadas, contato por e-mail de suporte e links de navegação.
  it('should render privacy title, motto, summary, detailed sections, support email, and navigation links', () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    const supportLink = hostEl.querySelector<HTMLAnchorElement>(
      '[data-testid="privacy-support-email"]',
    );

    // Assert
    expect(hostEl.textContent).toContain('Política de Privacidade');
    expect(hostEl.textContent).toContain(
      'Tratamos seus dados privados como gostaríamos que tratassem os nossos.',
    );
    expect(hostEl.querySelectorAll('.info-page__card')).toHaveLength(12);
    expect(hostEl.querySelectorAll('.info-page__card-list-item').length).toBeGreaterThan(0);
    expect(supportLink?.getAttribute('href')).toBe(`mailto:${environment.supportEmail}`);
    expect(supportLink?.textContent).toContain(environment.supportEmail);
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
});
