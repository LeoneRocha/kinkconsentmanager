import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { AuthUser, ChecklistSchema, LoginResponse } from '../../../../core/models';
import {
  ChecklistCatalogRequest,
  DEFAULT_CHECKLIST_CATALOG_REQUEST,
} from '../../../../core/repositories';
import {
  AccessibilityService,
  API_BASE_URL,
  AuthService,
  ChecklistAutosaveService,
  ChecklistSessionService,
  ChecklistStateService,
  UiFeedbackHostService,
  ChecklistCatalogService,
} from '../../../../core/services';
import { DashboardPageComponent } from './dashboard-page.component';
import {
  buildCompleteEditionSchema,
  buildGroup,
  buildMinimalEditionSchema,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  EDITION_SHARED_ITEM_ID,
} from '../../../../core/testing/checklist-schema.fixtures';
import {
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../../core/models/enums';

const MOCK_SCHEMA: ChecklistSchema = {
  schemaVersion: '1.0.0',
  scales: [
    {
      id: ChecklistScaleLevelType.Enjoy,
      order: 1,
      color: '#388E3C',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-check',
    },
  ],
  groups: [
    buildGroup({
      id: 'grp_bondage',
      order: 1,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [
        { id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix },
        { id: 'item_cuffs', type: ChecklistQuestionType.ScaleMatrix },
      ],
    }),
  ],
};

const MOCK_AUTH_USER: AuthUser = {
  id: 2,
  login: 'user.kink',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
};

describe('DashboardPageComponent', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let checklistState: ChecklistStateService;
  let router: Router;
  let httpMock: HttpTestingController;
  let feedbackMock: jest.Mocked<Pick<UiFeedbackHostService, 'success' | 'error' | 'confirm'>>;
  let checklistSessionMock: jest.Mocked<
    Pick<ChecklistSessionService, 'startNewWithConfirmation' | 'clearSessionCaches'>
  >;
  let getChecklistSchemaMock: jest.Mock<
    Observable<ChecklistSchema>,
    [request?: ChecklistCatalogRequest]
  >;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.classList.remove('app-read-aloud-icons');

    getChecklistSchemaMock = jest.fn(() => of(MOCK_SCHEMA));
    feedbackMock = {
      success: jest.fn(),
      error: jest.fn(),
      confirm: jest.fn<
        ReturnType<UiFeedbackHostService['confirm']>,
        Parameters<UiFeedbackHostService['confirm']>
      >(() => of(true)),
    };
    checklistSessionMock = {
      startNewWithConfirmation: jest.fn(
        async (_versionType: ChecklistVersionType) => 'started' as const,
      ),
      clearSessionCaches: jest.fn(() =>
        TestBed.inject(ChecklistAutosaveService).handleLogoutCleanup(),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        {
          provide: ChecklistCatalogService,
          useValue: {
            load: getChecklistSchemaMock,
            activate: jest.fn(),
            isEditionReady: jest.fn(() => true),
            ensureEditionActive: jest.fn(() => Promise.resolve()),
          },
        },
        {
          provide: UiFeedbackHostService,
          useValue: feedbackMock,
        },
        {
          provide: ChecklistSessionService,
          useValue: checklistSessionMock,
        },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        dashboardTitle: 'Painel Inicial',
        dashboardSubtitle: 'Escolha uma ferramenta.',
        dashboardSectionTitle: 'Ferramentas',
        dashboardStatusAvailable: 'Disponível',
        dashboardChecklistTitle: 'Checklist de Limites e Consentimento',
        dashboardChecklistDesc: 'Descrição do checklist.',
        dashboardChecklistCtaStart: 'Abrir Checklist',
        dashboardChecklistCtaContinue: 'Continuar Checklist',
        dashboardChecklistCtaStartNew: 'Iniciar novo',
        dashboardChecklistStartNewSuccess:
          'Novo preenchimento iniciado. Escolha um modo para começar.',
        dashboardChecklistStartNewError: 'Não foi possível iniciar um novo preenchimento.',
        confirmNo: 'Cancelar',
        notificationOkAction: 'OK',
        authCloudBadge: 'Recursos em Nuvem',
        authCloudTitle: 'Faça login para desbloquear recursos na nuvem',
        authCloudSubtitle: 'Sincronize seus dados.',
        authBenefitCloudSave: 'Salvar na nuvem',
        authBenefitShare: 'Compartilhar com parceiros',
        authBenefitCustomChecklist: 'Criar e personalizar seus próprios checklists',
        authBenefitCustomContracts: 'Gerar contratos personalizados e muitas novidades',
        authComingSoonBadge: 'Em breve',
        authCloudAdvanceCta: 'Avançar para login',
        authCloudSignedInTitle: 'Conta conectada à nuvem',
        authWelcomeBack: 'Bem-vindo(a) de volta',
        authCloudSignedInDesc: 'Sessão ativa.',
        authLogoutButton: 'Sair da conta',
        authLoginTitle: 'Entrar na sua conta',
        authLoginSubtitle: 'Informe seus dados.',
        authBackToBenefits: 'Voltar',
        authLoginIdentifierLabel: 'Login ou E-mail',
        authLoginIdentifierPlaceholder: 'seu.login',
        authPasswordLabel: 'Senha',
        authPasswordPlaceholder: 'Digite sua senha',
        authShowPassword: 'Mostrar senha',
        authHidePassword: 'Ocultar senha',
        authLoginSubmit: 'Entrar',
        authLoginSubmitting: 'Entrando...',
        authNoAccountPrompt: 'Não tem cadastro?',
        authNoAccountCta: 'Clique aqui',
        authRegisterTitle: 'Criar nova conta',
        authRegisterSubtitle: 'Cadastre seus dados.',
        authRegisterLoginLabel: 'Login',
        authRegisterLoginPlaceholder: 'seu.login',
        authRegisterEmailLabel: 'E-mail',
        authRegisterEmailPlaceholder: 'voce@exemplo.com',
        authRegisterPrivacyTitle: 'Sua privacidade vem em primeiro lugar',
        authRegisterPrivacyNotice: 'Não salvamos seu e-mail no banco pela LGPD.',
        authConfirmPasswordLabel: 'Confirmar senha',
        authConfirmPasswordPlaceholder: 'Repita sua senha',
        authPasswordHint: '8+ caracteres.',
        authRegisterSubmit: 'Criar conta',
        authRegisterSubmitting: 'Cadastrando...',
        authHaveAccountPrompt: 'Já tem cadastro?',
        authHaveAccountCta: 'Fazer login',
        authValidationRequired: 'Campo obrigatório.',
        authValidationLoginFormat: 'Login inválido.',
        authValidationEmailInvalid: 'E-mail inválido.',
        authValidationPasswordPolicy: 'Senha fraca.',
        authValidationPasswordMismatch: 'As senhas não conferem.',
        authLoginSuccess: 'Login realizado com sucesso!',
        authRegisterSuccess: 'Cadastro concluído!',
        authLogoutSuccess: 'Sessão encerrada.',
        authErrorLoginFailed: 'Erro no login.',
        authErrorRegisterFailed: 'Erro no cadastro.',
      },
    });
    translate.use('pt-BR');

    checklistState = TestBed.inject(ChecklistStateService);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: Exibição do Dashboard inicial com cartão do Checklist sem progresso salvo e com progresso local.
  // Objetivo: Garantir carregamento inicial do schema para contagem, exibição do cartão funcional e badge de progresso quando houver respostas.
  it('should render Checklist feature card and update badge/CTA when local progress exists', async () => {
    expect(getChecklistSchemaMock).toHaveBeenCalledWith(DEFAULT_CHECKLIST_CATALOG_REQUEST);
    const hostEl = fixture.nativeElement as HTMLElement;
    const card = hostEl.querySelector<HTMLElement>('[data-feature-id="checklist"]')!;
    expect(card).not.toBeNull();
    expect(card.textContent).toContain('Checklist de Limites e Consentimento');
    expect(card.textContent).toContain('Abrir Checklist');
    expect(card.querySelector('.dashboard__progress-badge')).toBeNull();
    expect(card.querySelector('[data-action="start-new-checklist"]')).toBeNull();
    expect(hostEl.querySelector('[data-testid="dashboard-read-hero"]')).toBeNull();

    TestBed.inject(AccessibilityService).toggleReadAloudIcons();
    fixture.detectChanges();
    expect(hostEl.querySelector('[data-testid="dashboard-read-hero"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="dashboard-read-cloud-section"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="dashboard-read-tools-section"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="dashboard-read-checklist"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="cloud-read-promo"]')).not.toBeNull();

    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(card.textContent).toContain('Continuar Checklist');
    expect(card.textContent).toContain('Iniciar novo');
    expect(card.querySelector('.dashboard__progress-badge')?.textContent).toContain('1 / 2 (50%)');
    expect(card.querySelector('[data-action="start-new-checklist"]')).not.toBeNull();
  });

  // Cenário: checklist da Edição Completa com uma resposta numa pergunta que só existe na Completa.
  // Objetivo: o progresso do painel usa o total de perguntas da Completa (RC-33).
  it('should show progress against the total of the Complete edition', async () => {
    checklistState.initializeSchema(buildCompleteEditionSchema());
    checklistState.setVersionType(ChecklistVersionType.Complete);
    checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const badge = (fixture.nativeElement as HTMLElement).querySelector(
      '.dashboard__progress-badge',
    );
    expect(badge?.textContent).toContain('1 / 3 (33%)');
  });

  // Cenário: checklist da Edição Mínima que guarda uma resposta de pergunta que só existe na Completa.
  // Objetivo: a Mínima não conta perguntas nem respostas da Completa (RC-33).
  it('should not count Complete-only questions in the Minimal edition progress', async () => {
    checklistState.initializeSchema(buildMinimalEditionSchema());
    checklistState.setItemAnswer(EDITION_SHARED_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const badge = (fixture.nativeElement as HTMLElement).querySelector(
      '.dashboard__progress-badge',
    );
    expect(badge?.textContent).toContain('1 / 1 (100%)');
  });

  // Cenário: Usuário com progresso no Dashboard confirma "Iniciar novo".
  // Objetivo: Resetar a sessão e ir para /checklist para escolher o modo.
  it('should start a new checklist from dashboard CTA and open the mode picker', async () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    checklistState.initializeSchema(MOCK_SCHEMA);
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('[data-action="start-new-checklist"]')!.click();
    await fixture.whenStable();

    expect(checklistSessionMock.startNewWithConfirmation).toHaveBeenCalledTimes(1);
    expect(checklistSessionMock.startNewWithConfirmation).toHaveBeenCalledWith(
      ChecklistVersionType.Minimal,
    );
    expect(feedbackMock.success).toHaveBeenCalledWith(
      'Novo preenchimento iniciado. Escolha um modo para começar.',
      expect.objectContaining({ actionLabel: 'OK' }),
    );
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Usuário com progresso cancela a confirmação de perda (feita pela sessão).
  // Objetivo: Nada é anunciado nem navegado.
  it('should neither toast nor navigate when the start-new confirmation is cancelled', async () => {
    // Arrange
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    checklistSessionMock.startNewWithConfirmation.mockResolvedValueOnce('cancelled');
    checklistState.initializeSchema(MOCK_SCHEMA);
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    fixture.detectChanges();

    // Act
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-action="start-new-checklist"]')!
      .click();
    await fixture.whenStable();

    // Assert
    expect(feedbackMock.success).not.toHaveBeenCalled();
    expect(feedbackMock.error).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: Clique do usuário no cartão do Checklist no Dashboard.
  // Objetivo: Navegar para a rota `/checklist` para escolha do modo de preenchimento.
  it('should navigate to /checklist when the Checklist card is clicked', () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    hostEl.querySelector<HTMLElement>('[data-feature-id="checklist"]')?.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
  });

  // Cenário: Clique em "Avançar para login" no banner promocional do Dashboard.
  // Objetivo: Redirecionar para a rota dedicada `/signin` sem abrir formulário inline.
  it('should navigate to /signin when advance-to-login CTA is clicked', () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    hostEl.querySelector<HTMLButtonElement>('[data-testid="cloud-advance-login-btn"]')!.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/signin']);
    expect(hostEl.querySelector('app-auth-login-form')).toBeNull();
    expect(hostEl.querySelector('app-auth-register-form')).toBeNull();
  });

  // Cenário: Usuário já autenticado no Dashboard solicita logout.
  // Objetivo: Encerrar sessão, limpar respostas locais e voltar ao CTA de login.
  it('should logout from connected banner and restore promo CTA', async () => {
    const futureExpiry = new Date(Date.now() + 3600_000).toISOString();
    const loginPayload: LoginResponse = {
      accessToken: 'jwt-token-xyz',
      refreshToken: 'refresh-xyz',
      expiresAtUtc: futureExpiry,
      refreshTokenExpiresAtUtc: futureExpiry,
      user: MOCK_AUTH_USER,
    };

    checklistState.initializeSchema(MOCK_SCHEMA);
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });

    const auth = TestBed.inject(AuthService);
    auth.login({ loginOrEmail: 'user.kink', password: 'Password1!' }).subscribe();
    const loginReq = httpMock.expectOne('https://api.example.test/api/v1/auth/login');
    loginReq.flush({ isSuccess: true, statusCode: 200, data: loginPayload });
    await fixture.whenStable();
    fixture.detectChanges();

    const profileReq = httpMock.expectOne('https://api.example.test/api/v1/profile');
    profileReq.flush(null, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.textContent).toContain('Bem-vindo(a) de volta');
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    hostEl.querySelector<HTMLButtonElement>('.cloud-banner__ghost-btn')!.click();
    const logoutReq = httpMock.expectOne('https://api.example.test/api/v1/auth/logout');
    logoutReq.flush({ isSuccess: true, statusCode: 200, data: true });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(checklistSessionMock.clearSessionCaches).toHaveBeenCalledTimes(1);
    expect(feedbackMock.success).toHaveBeenCalledWith('Sessão encerrada.');
    expect(navigateSpy).toHaveBeenCalledWith(['/'], { replaceUrl: true });
    expect(hostEl.querySelector('[data-testid="cloud-advance-login-btn"]')).not.toBeNull();
    expect(checklistState.answers()).toEqual({});
  });
});
