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
        termsSummaryTitle: 'Resumo rápido',
        termsSummaryBody: 'Ferramenta 18+.',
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
});
