import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { TermsContentComponent } from './terms-content.component';

describe('TermsContentComponent', () => {
  let fixture: ComponentFixture<TermsContentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TermsContentComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        termsPageTitle: 'Termos de Uso',
        termsPageSubtitle: 'Regras claras.',
        termsLastUpdated: 'Última atualização: 18 de dezembro de 2026',
        termsSummaryTitle: 'Resumo rápido',
        termsSummaryBody: 'Ferramenta 18+.',
        termsSensitiveDataNotice: 'Atenção: dados sensíveis.',
        termsSecEligibilityTitle: '1. Elegibilidade',
        termsSecEligibilityBody: 'Condições.',
        termsSecEligibilityItemAcceptance: 'Aceitação.',
        termsSecEligibilityItemAge: '18+.',
        termsSecEligibilityItemCapacity: 'Capacidade.',
        termsSecServiceTitle: '2. Serviço',
        termsSecServiceBody: 'Finalidade.',
        termsSecServiceItemPurpose: 'Limites.',
        termsSecServiceItemNotAdvice: 'Sem aconselhamento.',
        termsSecServiceItemConsent: 'Consentimento.',
        termsSecAccountTitle: '3. Contas',
        termsSecAccountBody: 'Opcional.',
        termsSecAccountItemOptional: 'Funciona sem conta.',
        termsSecAccountItemSecurity: 'Credenciais.',
        termsSecAccountItemNickname: 'Apelido.',
        termsSecConductTitle: '4. Uso',
        termsSecConductBody: 'Proibições.',
        termsSecConductItemMinors: 'Sem menores.',
        termsSecConductItemPrivacy: 'Privacidade.',
        termsSecConductItemAbuse: 'Sem abuso.',
        termsSecConductItemIllegal: 'Sem ilegalidades.',
        termsSecContentTitle: '5. Conteúdo',
        termsSecContentBody: 'Direitos.',
        termsSecContentItemOwnership: 'Seu conteúdo.',
        termsSecContentItemSharing: 'Links.',
        termsSecContentItemIp: 'Propriedade intelectual.',
        termsSecAvailabilityTitle: '6. Disponibilidade',
        termsSecAvailabilityBody: 'Continuidade.',
        termsSecAvailabilityItemAsIs: 'Conforme disponível.',
        termsSecAvailabilityItemUserTermination: 'Encerramento.',
        termsSecAvailabilityItemEnforcement: 'Suspensão.',
        termsSecLiabilityTitle: '7. Isenção',
        termsSecLiabilityBody: 'Limites.',
        termsSecLiabilityItemWarranties: 'Garantias.',
        termsSecLiabilityItemResponsibility: 'Responsabilidade.',
        termsSecChangesTitle: '8. Alterações',
        termsSecChangesBody: 'Atualizações.',
        termsSecContactTitle: '9. Contato',
        termsSecContactBody: 'Fale conosco.',
        termsSecContactEmailCta: 'E-mail',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(TermsContentComponent);
    await fixture.whenStable();
  });

  // Cenário: Renderização padrão do conteúdo completo dos termos e modo embutido em popup.
  // Objetivo: Garantir que os 10 cards e contato são exibidos e o cabeçalho é ocultado no modo embutido.
  it('should render all 10 cards by default and hide page header when embedded is true', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.info-page__header')).not.toBeNull();
    expect(hostEl.querySelectorAll('.info-page__card')).toHaveLength(10);
    expect(
      hostEl
        .querySelector<HTMLAnchorElement>('[data-testid="terms-support-email"]')
        ?.getAttribute('href'),
    ).toBe(`mailto:${environment.supportEmail}`);

    fixture.componentRef.setInput('embedded', true);
    await fixture.whenStable();

    expect(hostEl.querySelector('.info-page__header')).toBeNull();
    expect(hostEl.querySelectorAll('.info-page__card')).toHaveLength(10);
  });

  // Cenário: Leitor dos Termos aberto no cadastro ou em /terms/accept (modo embutido).
  // Objetivo: Garantir que a data de última atualização apareça também sem o cabeçalho da página.
  it('should show the last updated date both in the page and in embedded mode', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const selector = '[data-testid="terms-last-updated"]';

    expect(hostEl.querySelectorAll(selector)).toHaveLength(1);
    expect(hostEl.querySelector(`.info-page__header ${selector}`)?.textContent?.trim()).toBe(
      'Última atualização: 18 de dezembro de 2026',
    );

    fixture.componentRef.setInput('embedded', true);
    await fixture.whenStable();

    expect(hostEl.querySelector('.info-page__header')).toBeNull();
    expect(hostEl.querySelectorAll(selector)).toHaveLength(1);
    expect(hostEl.querySelector(selector)?.textContent?.trim()).toBe(
      'Última atualização: 18 de dezembro de 2026',
    );
  });

  // Cenário: Pessoa lê o resumo dos Termos, que trata de dados íntimos.
  // Objetivo: Garantir que o aviso de dado sensível apareça no card do resumo, em destaque, e na leitura em voz alta.
  it('should render the sensitive data notice emphasized inside the summary card and in its speech', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    const summary = hostEl.querySelector('[data-section-id="summary"]')!;
    const notice = summary.querySelector('[data-testid="terms-sensitive-notice"]');
    const body = summary.querySelector('.info-page__card-body');

    expect(notice?.querySelector('strong')?.textContent?.trim()).toBe('Atenção: dados sensíveis.');
    expect(body?.nextElementSibling).toBe(notice);
    expect(hostEl.querySelectorAll('.info-page__card')).toHaveLength(10);

    const speech = (
      fixture.componentInstance as unknown as { speechForSummary(): string }
    ).speechForSummary();

    expect(speech).toBe('Resumo rápido. Ferramenta 18+. Atenção: dados sensíveis');
    expect(speech).not.toContain('..');
  });
});
