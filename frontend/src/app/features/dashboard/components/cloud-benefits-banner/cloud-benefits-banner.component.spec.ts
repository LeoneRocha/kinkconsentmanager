import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthUser } from '../../../../core/models';
import {
  CloudBenefitItem,
  CloudBenefitsBannerComponent,
  DEFAULT_CLOUD_BENEFITS,
} from './cloud-benefits-banner.component';

const MOCK_USER: AuthUser = {
  id: 7,
  login: 'alex.silva',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
};

describe('CloudBenefitsBannerComponent', () => {
  let fixture: ComponentFixture<CloudBenefitsBannerComponent>;
  let component: CloudBenefitsBannerComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CloudBenefitsBannerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        authCloudBadge: 'Recursos em Nuvem',
        authCloudTitle: 'Faça login para desbloquear recursos na nuvem',
        authCloudSubtitle: 'Sincronize seu checklist.',
        authBenefitCloudSave: 'Salvar na nuvem',
        authBenefitShare: 'Compartilhar com parceiros',
        authBenefitCustomChecklist: 'Criar e personalizar seus próprios checklists',
        authBenefitCustomContracts: 'Gerar contratos personalizados e muitas novidades',
        authAvailableBadge: 'Disponível',
        authComingSoonBadge: 'Em breve',
        authBenefitsToggleLabel: 'Vantagens do cadastro on-line',
        authBenefitsExpandHint: 'Ver vantagens',
        authBenefitsCollapseHint: 'Ocultar',
        authCloudAdvanceCta: 'Avançar para login',
        authCloudSignedInTitle: 'Conta conectada à nuvem',
        authWelcomeBack: 'Bem-vindo(a/e) de volta',
        authCloudSignedInDesc: 'Sessão ativa.',
        authLogoutButton: 'Sair da conta',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(CloudBenefitsBannerComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Usuário não autenticado visualiza o cartão inicial recolhido e clica em avançar para login.
  // Objetivo: Garantir que a lista de vantagens inicia recolhida e que o CTA de login emite advanceRequested.
  it('should start with benefits collapsed and emit advanceRequested when login CTA is clicked', async () => {
    // Arrange
    const emitSpy = jest.spyOn(component.advanceRequested, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;
    const toggleBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="cloud-benefits-toggle"]',
    )!;

    // Assert (collapsed initially)
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(hostEl.querySelector('[data-testid="cloud-benefits-list"]')).toBeNull();

    // Act
    const advanceBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="cloud-advance-login-btn"]',
    )!;
    advanceBtn.click();
    await fixture.whenStable();

    // Assert
    expect(emitSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Usuário expande e recolhe a lista de vantagens do cadastro on-line.
  // Objetivo: Exibir os itens disponíveis com tag "Disponível", os futuros com "Em breve" e alternar estado aria-expanded.
  it('should toggle expandable benefits list with updated availability statuses', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;
    const toggleBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="cloud-benefits-toggle"]',
    )!;

    // Act - expand
    toggleBtn.click();
    await fixture.whenStable();

    // Assert - expanded
    const listEl = hostEl.querySelector<HTMLUListElement>('[data-testid="cloud-benefits-list"]');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(listEl).not.toBeNull();

    const cloudSaveItem = listEl!.querySelector<HTMLElement>('[data-benefit-id="cloud-save"]');
    const shareItem = listEl!.querySelector<HTMLElement>('[data-benefit-id="share"]');
    const customChecklistItem = listEl!.querySelector<HTMLElement>(
      '[data-benefit-id="custom-checklist"]',
    );
    const customContractsItem = listEl!.querySelector<HTMLElement>(
      '[data-benefit-id="custom-contracts"]',
    );

    expect(cloudSaveItem?.textContent).toContain('Salvar na nuvem');
    expect(cloudSaveItem?.textContent).toContain('Disponível');
    expect(shareItem?.textContent).toContain('Compartilhar com parceiros');
    expect(shareItem?.textContent).toContain('Disponível');
    expect(customChecklistItem?.textContent).toContain(
      'Criar e personalizar seus próprios checklists',
    );
    expect(customChecklistItem?.textContent).toContain('Em breve');
    expect(customContractsItem?.textContent).toContain(
      'Gerar contratos personalizados e muitas novidades',
    );
    expect(customContractsItem?.textContent).toContain('Em breve');

    // Act - collapse
    toggleBtn.click();
    await fixture.whenStable();

    // Assert - collapsed
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(hostEl.querySelector('[data-testid="cloud-benefits-list"]')).toBeNull();
  });

  // Cenário: Nova vantagem on-line adicionada dinamicamente via input benefits.
  // Objetivo: Garantir que a lista expansível aceita novas funcionalidades configuradas no catálogo de benefícios.
  it('should render custom benefits passed via input when expanded', async () => {
    // Arrange
    const customBenefits: readonly CloudBenefitItem[] = [
      ...DEFAULT_CLOUD_BENEFITS,
      {
        id: 'custom-perk',
        icon: 'fa-solid fa-star',
        labelKey: 'authBenefitShare',
        status: 'available',
      },
    ];
    fixture.componentRef.setInput('benefits', customBenefits);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const toggleBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="cloud-benefits-toggle"]',
    )!;

    // Act
    toggleBtn.click();
    await fixture.whenStable();

    // Assert
    const customRow = hostEl.querySelector<HTMLElement>('[data-benefit-id="custom-perk"]');
    expect(customRow).not.toBeNull();
    expect(customRow?.textContent).toContain('Disponível');
  });

  // Cenário: Usuário já autenticado visualiza o estado conectado e solicita logout.
  // Objetivo: Exibir identidade autenticada e emitir logoutRequested ao clicar em sair.
  it('should render connected user details and emit logoutRequested', async () => {
    // Arrange
    fixture.componentRef.setInput('user', MOCK_USER);
    await fixture.whenStable();

    const logoutSpy = jest.spyOn(component.logoutRequested, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    const logoutBtn = hostEl.querySelector<HTMLButtonElement>('.cloud-banner__ghost-btn')!;
    logoutBtn.click();
    await fixture.whenStable();

    // Assert
    expect(hostEl.querySelector('.cloud-banner__pill')).toBeNull();
    expect(hostEl.textContent).toContain('Bem-vindo(a/e) de volta');
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});
