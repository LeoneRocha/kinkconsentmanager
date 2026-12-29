import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { AuthUser, ChecklistViewMode, LoginResponse } from '../../../../core/models';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../../../../core/models/enums';
import { CHECKLIST_CATALOG_ADAPTERS } from '../../../../core/repositories';
import {
  AccessibilityService,
  API_BASE_URL,
  AuthService,
  ChecklistAutosaveService,
  ChecklistSessionService,
  ChecklistStateService,
  TelemetryService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { ChecklistCloudAutosaveService } from '../../../../core/services/checklist-cloud-autosave.service';
import { ChecklistLocalAutosaveService } from '../../../../core/services/checklist-local-autosave.service';
import {
  buildEditionCatalogAdapter,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  EDITION_SHARED_ITEM_ID,
} from '../../../../core/testing/checklist-schema.fixtures';
import { loadLocaleBundle } from '../../../../core/testing/i18n-bundles.fixtures';
import { settle } from '../../../../core/testing/settle';
import { DashboardPageComponent } from './dashboard-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

const MOCK_AUTH_USER: AuthUser = {
  id: 2,
  login: 'user.kink',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
};

const MINIMAL = ChecklistVersionType.Minimal;
const COMPLETE = ChecklistVersionType.Complete;

describe('DashboardPageComponent', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let checklistState: ChecklistStateService;
  let router: Router;
  let httpMock: HttpTestingController;
  let confirmSpy: jest.Mock;
  let feedbackMock: { success: jest.Mock; error: jest.Mock; confirm: jest.Mock };
  let navigateSpy: jest.SpyInstance;
  let trackSpy: jest.SpyInstance;
  let localSaveSpy: jest.SpyInstance;

  async function render(): Promise<void> {
    await fixture.whenStable();
    await settle();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** Ajustes antes de criar o componente: edições oferecidas, catálogo e espiões. */
  interface SetupOptions {
    readonly adapter?: ReturnType<typeof buildEditionCatalogAdapter>;
    readonly beforeCreate?: () => void;
  }

  async function setup(options: SetupOptions = {}): Promise<void> {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: options.adapter ?? buildEditionCatalogAdapter(),
          multi: true,
        },
        { provide: UiFeedbackHostService, useValue: feedbackMock },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', loadLocaleBundle('pt-BR').mergedUi as never);
    translate.use('pt-BR');

    checklistState = TestBed.inject(ChecklistStateService);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    trackSpy = jest.spyOn(TestBed.inject(TelemetryService), 'trackEvent');
    localSaveSpy = jest
      .spyOn(TestBed.inject(ChecklistLocalAutosaveService), 'save')
      .mockResolvedValue({ saved: true, savedAt: '2026-12-23T12:00:00.000Z' });
    options.beforeCreate?.();
    fixture = TestBed.createComponent(DashboardPageComponent);
    await render();
  }

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const card = (): HTMLElement => host().querySelector<HTMLElement>('.dashboard__card')!;
  const button = (action: string): HTMLButtonElement =>
    card().querySelector<HTMLButtonElement>(`button[data-action="${action}"]`)!;

  async function useComplete(): Promise<void> {
    await TestBed.inject(ChecklistSessionService).startNew(COMPLETE);
    await render();
  }

  async function click(action: string): Promise<void> {
    button(action).click();
    await render();
  }

  beforeEach(async () => {
    clearBrowserStorage();
    document.documentElement.classList.remove('app-read-aloud-icons');
    confirmSpy = jest.fn(() => of(true));
    feedbackMock = { success: jest.fn(), error: jest.fn(), confirm: confirmSpy };
    await setup();
  });

  afterEach(() => {
    httpMock.verify();
    clearBrowserStorage();
    jest.restoreAllMocks();
  });

  // Cenário: painel inicial sem respostas.
  // Objetivo: seção "Ferramentas" com o cartão do checklist primeiro, dois botões, legenda e nenhum cartão de edição.
  it('should render the Tools section with the checklist card first', () => {
    // Assert
    expect(host().textContent).toContain('Ferramentas');
    expect(host().textContent).toContain('Escolha uma ferramenta abaixo para utilizar.');
    expect(host().querySelectorAll('.dashboard__card')).toHaveLength(2);
    expect(host().querySelector('[data-edition]')).toBeNull();
    expect(card().querySelector('h3')?.textContent?.trim()).toBe('Checklist');
    expect(card().textContent).toContain(
      'Escolha entre a Edição Mínima, a Simplificada e a Completa, ou comece já pelo Preenchimento Rápido.',
    );
    expect(button('choose').textContent?.trim()).toBe('Escolher edição');
    expect(button('quick-fill').textContent?.trim()).toBe('Começar no Preenchimento Rápido');
    expect(card().querySelector('#dashboard-checklist-legend')?.textContent).toContain(
      'O Preenchimento Rápido mostra uma pergunta por vez e funciona bem no celular. Se você já começou, o botão continua no modo que você estava usando.',
    );
    expect(card().textContent).not.toContain('Em uso');
    expect(host().querySelector('[role="link"]')).toBeNull();
  });

  // Cenário: cartão do glossário na seção "Ferramentas".
  // Objetivo: mostrar título, descrição e um link real para /glossary, incluídos na leitura em voz alta da seção.
  it('should render the glossary card linking to the glossary', () => {
    // Arrange
    const glossary = host().querySelector<HTMLElement>('[data-testid="dashboard-glossary-card"]')!;

    // Act
    const link = glossary.querySelector<HTMLAnchorElement>(
      '[data-testid="dashboard-glossary-link"]',
    );
    const sectionSpeech = fixture.componentInstance['speechForToolsSection']();

    // Assert
    expect(glossary.querySelector('h3')?.textContent?.trim()).toBe('Glossário');
    expect(glossary.textContent).toContain('Entenda os termos de BDSM, kink e consentimento');
    expect(link?.textContent?.trim()).toBe('Abrir glossário');
    expect(link?.getAttribute('href')).toBe('/glossary');
    expect(sectionSpeech).toContain('Glossário');
  });

  // Cenário: botão "Escolher edição".
  // Objetivo: abrir a tela de início sem tocar no checklist.
  it('should open the checklist start screen', async () => {
    // Act
    await click('choose');

    // Assert
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
    expect(localSaveSpy).not.toHaveBeenCalled();
  });

  // Cenário: "Começar no Preenchimento Rápido" sem checklist.
  // Objetivo: abrir direto o preenchimento no modo Rápido, na Mínima (0), sem diálogo.
  it('should start Quick Fill on the Minimal edition', async () => {
    // Act
    await click('quick-fill');

    // Assert
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(checklistState.viewMode()).toBe('quick_fill');
    expect(checklistState.hasConfirmedStartMode()).toBe(true);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
    expect(trackSpy).toHaveBeenCalledWith('checklist_mode_selected', {
      mode: 'quick_fill',
      source: 'dashboard',
    });
  });

  // Cenário: edição Completa definida, mas sem respostas.
  // Objetivo: começar troca para a Mínima sem diálogo.
  it('should switch to Minimal when starting from an empty Complete checklist', async () => {
    // Arrange
    await useComplete();

    // Act
    await click('quick-fill');

    // Assert
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: sincronização em erro ao trocar para a Mínima.
  // Objetivo: mostrar o erro sem trocar nem navegar.
  it('should refuse to switch to Minimal while the sync is failing', async () => {
    // Arrange
    await useComplete();
    TestBed.inject(ChecklistCloudAutosaveService)['syncErrorSignal'].set(true);

    // Act
    await click('quick-fill');

    // Assert
    expect(feedbackMock.error).toHaveBeenCalled();
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: checklist Completo em andamento, preenchido no Preenchimento Rápido.
  // Objetivo: "Continuar no Preenchimento Rápido" com selo e progresso, sem sobrescrever nada.
  it('should continue the checklist in use in Quick Fill', async () => {
    // Arrange
    await useComplete();
    checklistState.setViewMode('quick_fill');
    checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await render();
    const label = button('quick-fill').textContent?.trim();
    const text = card().textContent;

    // Act
    await click('quick-fill');

    // Assert
    expect(label).toBe('Continuar no Preenchimento Rápido');
    expect(text).toContain('Em uso');
    expect(text).toContain('1 / 3 (33%)');
    expect(card().querySelector('.dashboard__status-badge')?.textContent).toContain('Em uso');
    expect(card().querySelector('.sr-only')?.textContent).toContain(
      'Em andamento: 1 de 3 perguntas respondidas',
    );
    expect(card().querySelector('.dashboard__progress-badge--complete')).toBeNull();
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(checklistState.viewMode()).toBe('quick_fill');
    expect(Object.keys(checklistState.answers())).toEqual([EDITION_COMPLETE_ONLY_ITEM_ID]);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: todas as perguntas da Mínima respondidas.
  // Objetivo: o selo de progresso passa ao estado completo, com rótulo próprio.
  it('should mark the progress badge as complete at 100%', async () => {
    // Act
    checklistState.setItemAnswer(EDITION_SHARED_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await render();

    // Assert
    const badge = card().querySelector('.dashboard__progress-badge')!;
    expect(badge.classList).toContain('dashboard__progress-badge--complete');
    expect(badge.getAttribute('title')).toBe('Tudo respondido');
    expect(badge.textContent).toContain('1 / 1 (100%)');
  });

  // Cenário: restauração do salvamento pendente e depois concluída.
  // Objetivo: o início rápido espera; escolher o checklist fica sempre disponível.
  it('should disable only the quick button until the restore finishes', async () => {
    // Arrange
    let finishRestore: (restored: boolean) => void = () => undefined;
    await setup({
      beforeCreate: () => {
        jest.spyOn(TestBed.inject(ChecklistAutosaveService), 'restoreFromAutosave').mockReturnValue(
          new Promise<boolean>((resolve) => {
            finishRestore = resolve;
          }),
        );
      },
    });
    const disabledWhilePending = [button('choose').disabled, button('quick-fill').disabled];

    // Act
    finishRestore(false);
    await render();

    // Assert
    expect(disabledWhilePending).toEqual([false, true]);
    expect(button('quick-fill').disabled).toBe(false);
  });

  // Cenário: o catálogo da edição salva (Completa) não carrega.
  // Objetivo: não trocar de edição às cegas e explicar no cartão.
  it('should block switching editions when the schema fails to load', async () => {
    // Arrange
    const adapter = buildEditionCatalogAdapter();
    adapter.load = () => throwError(() => new Error('offline'));

    // Act
    await setup({
      adapter,
      beforeCreate: () => TestBed.inject(ChecklistStateService).setVersionType(COMPLETE),
    });

    // Assert
    expect(button('quick-fill').disabled).toBe(true);
    expect(card().querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar seu preenchimento. Recarregue a página.',
    );
  });

  // Cenário: leitura em voz alta ligada.
  // Objetivo: ler textos, botões e legenda do cartão.
  it('should read the checklist card aloud', () => {
    // Arrange
    const accessibility = TestBed.inject(AccessibilityService);
    const speak = jest.spyOn(accessibility, 'speak').mockImplementation(() => undefined);
    accessibility.toggleReadAloudIcons();
    fixture.detectChanges();

    // Act
    host().querySelector<HTMLElement>('[data-testid="dashboard-read-checklist"]')!.click();
    host().querySelector<HTMLElement>('[data-testid="dashboard-read-tools-section"]')!.click();

    // Assert
    expect(speak.mock.calls[0][0]).toContain('Escolher edição. Começar no Preenchimento Rápido');
    expect(speak.mock.calls[1][0]).toContain('Ferramentas. Checklist');
  });

  // Cenário: Clique em "Avançar para login" no banner promocional do Dashboard.
  // Objetivo: Redirecionar para a rota dedicada `/signin` sem abrir formulário inline.
  it('should navigate to /signin when advance-to-login CTA is clicked', () => {
    // Act
    host().querySelector<HTMLButtonElement>('[data-testid="cloud-advance-login-btn"]')!.click();

    // Assert
    expect(navigateSpy).toHaveBeenCalledWith(['/signin']);
    expect(host().querySelector('app-auth-login-form')).toBeNull();
    expect(host().querySelector('app-auth-register-form')).toBeNull();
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

    checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });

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
    hostEl.querySelector<HTMLButtonElement>('.cloud-banner__ghost-btn')!.click();
    const logoutReq = httpMock.expectOne('https://api.example.test/api/v1/auth/logout');
    logoutReq.flush({ isSuccess: true, statusCode: 200, data: true });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(feedbackMock.success).toHaveBeenCalledWith(
      loadLocaleBundle('pt-BR').dict.ui['authLogoutSuccess'],
    );
    expect(navigateSpy).toHaveBeenCalledWith(['/'], { replaceUrl: true });
    expect(hostEl.querySelector('[data-testid="cloud-advance-login-btn"]')).not.toBeNull();
    expect(checklistState.answers()).toEqual({});
  });

  // Cenário: o painel é destruído antes de o servidor responder à saída.
  // Objetivo: as respostas da conta saem da memória mesmo assim, sem forçar navegação.
  it('should clear the session caches when destroyed before the logout response', async () => {
    // Arrange
    const clear = jest.spyOn(TestBed.inject(ChecklistSessionService), 'clearSessionCaches');
    TestBed.inject(AuthService)
      .login({ loginOrEmail: 'user.kink', password: 'Password1!' })
      .subscribe();
    httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: MOCK_AUTH_USER,
        accessToken: 'jwt-token-xyz',
        expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
      },
    });
    fixture.componentInstance['handleLogout']();
    fixture.destroy();
    httpMock.match('https://api.example.test/api/v1/profile');

    // Act
    httpMock
      .expectOne('https://api.example.test/api/v1/auth/logout')
      .flush({ isSuccess: true, statusCode: 200, data: true });

    // Assert
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: preenchimento em andamento usado por último em cada modo.
  // Objetivo: o botão diz o modo salvo e o abre.
  it.each<[ChecklistViewMode, string]>([
    ['classic', 'Continuar no Modo Clássico'],
    ['quick_fill', 'Continuar no Preenchimento Rápido'],
    ['stepper', 'Continuar no Modo Guiado'],
    ['full', 'Continuar na Página Única'],
  ])('should continue in the saved mode %s', async (mode, expected) => {
    // Arrange
    checklistState.setViewMode(mode);
    checklistState.setItemAnswer(EDITION_SHARED_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await render();
    const label = button('quick-fill').textContent?.trim();

    // Act
    await click('quick-fill');

    // Assert
    expect(label).toBe(expected);
    expect(checklistState.viewMode()).toBe(mode);
    expect(trackSpy).toHaveBeenCalledWith('checklist_mode_selected', {
      mode,
      source: 'dashboard',
    });
  });

  // Cenário: rascunho antigo, sem modo salvo, no computador e no celular.
  // Objetivo: seguir a sugestão do aparelho, e não o padrão 'stepper' do estado.
  it.each<[boolean, ChecklistViewMode, string]>([
    [false, 'classic', 'Continuar no Modo Clássico'],
    [true, 'quick_fill', 'Continuar no Preenchimento Rápido'],
  ])(
    'should suggest a mode for a draft without one (handset: %s)',
    async (handset, mode, label) => {
      // Arrange
      jest
        .spyOn(BreakpointObserver.prototype, 'observe')
        .mockReturnValue(of({ matches: handset, breakpoints: {} }));
      await setup();
      checklistState.restoreFromEncryptedAutosave({
        answers: { [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Enjoy } },
      });
      await render();
      const shown = button('quick-fill').textContent?.trim();

      // Act
      await click('quick-fill');

      // Assert
      expect(shown).toBe(label);
      expect(checklistState.viewMode()).toBe(mode);
    },
  );
});
