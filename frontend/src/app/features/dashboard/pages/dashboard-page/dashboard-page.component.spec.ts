import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import uiBehaviorJson from '../../../../core/config/ui-behavior.json';
import { AuthUser, LoginResponse } from '../../../../core/models';
import {
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../../core/models/enums';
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
    readonly offered?: readonly number[];
    readonly adapter?: ReturnType<typeof buildEditionCatalogAdapter>;
    readonly beforeCreate?: () => void;
  }

  async function setup(options: SetupOptions = {}): Promise<void> {
    const offered = options.offered ?? [0, 1];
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
        {
          provide: UI_BEHAVIOR_CONFIG,
          useValue: { ...uiBehaviorJson, checklistVersions: { offered } },
        },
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
  const card = (edition: ChecklistVersionType): HTMLElement | null =>
    host().querySelector<HTMLElement>(`article[data-edition="${edition}"]`);
  const actionsOf = (edition: ChecklistVersionType): string[] =>
    Array.from(card(edition)!.querySelectorAll('button[data-action]')).map(
      (button) => button.getAttribute('data-action') as string,
    );
  const button = (edition: ChecklistVersionType, action: string): HTMLButtonElement =>
    card(edition)!.querySelector<HTMLButtonElement>(`button[data-action="${action}"]`)!;

  async function answerShared(): Promise<void> {
    checklistState.setItemAnswer(EDITION_SHARED_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await render();
  }

  async function useComplete(): Promise<void> {
    await TestBed.inject(ChecklistSessionService).startNew(COMPLETE);
    checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await render();
  }

  async function click(edition: ChecklistVersionType, action: string): Promise<void> {
    button(edition, action).click();
    await render();
  }

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.classList.remove('app-read-aloud-icons');
    confirmSpy = jest.fn(() => of(true));
    feedbackMock = { success: jest.fn(), error: jest.fn(), confirm: confirmSpy };
    await setup();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: painel sem respostas.
  // Objetivo: seção "Checklists", um cartão por edição oferecida, contagem pelo catálogo, só "Começar" e sem link.
  it('should render one card per offered edition with only the start button', () => {
    // Assert
    expect(host().querySelector('.dashboard__grid')).not.toBeNull();
    expect(host().textContent).toContain('Checklists');
    expect(host().querySelectorAll('app-checklist-edition-card')).toHaveLength(2);
    expect(card(MINIMAL)!.textContent).toContain('Checklist Mínimo');
    expect(card(MINIMAL)!.textContent).toContain('1 perguntas essenciais');
    expect(card(COMPLETE)!.textContent).toContain('Checklist Completo');
    expect(card(COMPLETE)!.textContent).toContain('3 perguntas, com práticas de nicho');
    expect(actionsOf(MINIMAL)).toEqual(['start']);
    expect(actionsOf(COMPLETE)).toEqual(['start']);
    expect(host().querySelector('[role="link"]')).toBeNull();
    expect(button(COMPLETE, 'start').getAttribute('aria-label')).toBe(
      'Começar: Checklist Completo',
    );
  });

  // Cenário: `checklistVersions.offered` só com a Mínima (0).
  // Objetivo: a Completa some do painel.
  it('should hide the Complete edition when offered is [0]', async () => {
    // Act
    await setup({ offered: [0] });

    // Assert
    expect(card(MINIMAL)).not.toBeNull();
    expect(card(COMPLETE)).toBeNull();
    expect(host().textContent).not.toContain('Checklist Completo');
  });

  // Cenário: "Começar" na edição já definida (Mínima).
  // Objetivo: só abre o checklist, sem confirmação, e a telemetria leva apenas o número da edição.
  it('should open the checklist when starting the current edition', async () => {
    // Act
    await click(MINIMAL, 'start');

    // Assert
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
    expect(trackSpy).toHaveBeenCalledWith('dashboard_checklist_edition_started', {
      edition: MINIMAL,
    });
  });

  // Cenário: "Começar" no cartão da Completa sem nenhuma resposta.
  // Objetivo: define a edição Completa e abre o checklist sem diálogo.
  it('should set the Complete edition and open it when starting it', async () => {
    // Act
    await click(COMPLETE, 'start');

    // Assert
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
  });

  // Cenário: Mínima em uso, com uma resposta.
  // Objetivo: selo e progresso na Mínima; na Completa, "Continuar e migrar" no lugar do continuar, mais "Iniciar novo".
  it('should offer continue on the Minimal card and continue-and-switch on the Complete card', async () => {
    // Act
    await answerShared();

    // Assert
    expect(card(MINIMAL)!.textContent).toContain('Em uso');
    expect(card(MINIMAL)!.textContent).toContain('1 / 1 (100%)');
    expect(actionsOf(MINIMAL)).toEqual(['continue', 'startNew']);
    expect(actionsOf(COMPLETE)).toEqual(['upgrade', 'startNew']);
    expect(button(MINIMAL, 'continue').textContent?.trim()).toBe('Continuar');
    expect(button(COMPLETE, 'upgrade').textContent).toContain('Continuar e migrar');
    expect(button(COMPLETE, 'startNew').textContent).toContain('Iniciar novo na Completa');
    expect(button(MINIMAL, 'continue').classList).toContain('edition-card__button--filled');
    expect(button(COMPLETE, 'upgrade').classList).not.toContain('edition-card__button--filled');
    expect(card(MINIMAL)!.querySelector('.sr-only')?.textContent).toContain('1 de 1 respondidas');
    expect(card(COMPLETE)!.textContent).toContain(
      'Suas respostas são mantidas. Depois não dá para voltar à Mínima.',
    );
    expect(card(COMPLETE)!.textContent).not.toContain('Em uso');
  });

  // Cenário: "Continuar" no cartão em uso.
  // Objetivo: abrir o checklist.
  it('should open the checklist when continuing', async () => {
    // Arrange
    await answerShared();

    // Act
    await click(MINIMAL, 'continue');

    // Assert
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
  });

  // Cenário: migração confirmada.
  // Objetivo: respostas mantidas, selo muda para a Completa com o progresso dela, um aviso, telemetria numérica e abertura.
  it('should keep the answers and move the in-use badge after switching', async () => {
    // Arrange
    await answerShared();

    // Act
    await click(COMPLETE, 'upgrade');

    // Assert
    expect(confirmSpy.mock.calls[0][0]).toMatchObject({
      title: 'Migrar para a edição Completa?',
      message:
        'Respostas mantidas: 1. Perguntas novas, ainda sem resposta: 2. Depois não será possível voltar para a Mínima.',
      confirmLabel: 'Sim, migrar para a Completa',
    });
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(card(COMPLETE)!.textContent).toContain('Em uso');
    expect(card(COMPLETE)!.textContent).toContain('1 / 3 (33%)');
    expect(card(MINIMAL)!.textContent).not.toContain('Em uso');
    expect(actionsOf(MINIMAL)).toEqual(['startNew']);
    expect(button(MINIMAL, 'startNew').textContent).toContain('Iniciar novo na Mínima');
    const message = 'Edição Completa ativada. Suas respostas foram mantidas.';
    expect(feedbackMock.success).toHaveBeenCalledTimes(1);
    expect(feedbackMock.success).toHaveBeenCalledWith(message);
    expect(card(MINIMAL)!.textContent).toContain(
      'Para usar a Mínima, é preciso começar um novo preenchimento.',
    );
    expect(trackSpy).toHaveBeenCalledWith('dashboard_checklist_edition_upgraded', {
      from: MINIMAL,
      to: COMPLETE,
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
  });

  // Cenário: migração cancelada no diálogo.
  // Objetivo: nada muda nos cartões nem é salvo.
  it('should change nothing when the switch is cancelled', async () => {
    // Arrange
    await answerShared();
    confirmSpy.mockReturnValueOnce(of(false));

    // Act
    await click(COMPLETE, 'upgrade');

    // Assert
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(actionsOf(COMPLETE)).toEqual(['upgrade', 'startNew']);
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(localSaveSpy).not.toHaveBeenCalled();
    expect(feedbackMock.success).not.toHaveBeenCalled();
  });

  // Cenário: migração confirmada, mas o salvamento falha.
  // Objetivo: aviso de erro e cartões inalterados.
  it('should keep the Minimal edition when saving the switch fails', async () => {
    // Arrange
    await answerShared();
    localSaveSpy.mockResolvedValue({ saved: false, savedAt: null });

    // Act
    await click(COMPLETE, 'upgrade');

    // Assert
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(card(MINIMAL)!.textContent).toContain('1 / 1 (100%)');
    expect(actionsOf(COMPLETE)).toEqual(['upgrade', 'startNew']);
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(feedbackMock.error).toHaveBeenCalledWith(
      'Não foi possível mudar a edição. Tente novamente.',
    );
  });

  // Cenário: "Iniciar novo" no cartão da Completa com a Mínima em uso.
  // Objetivo: a confirmação avisa a substituição e a perda; o novo preenchimento nasce na Completa.
  it('should start new on the Complete card after warning about the Minimal progress', async () => {
    // Arrange
    await answerShared();

    // Act
    await click(COMPLETE, 'startNew');

    // Assert
    const { message } = confirmSpy.mock.calls[0][0] as { message: string };
    expect(message).toContain('será apagado deste aparelho e um novo começa na edição Completa');
    expect(message).toContain('baixe um backup (JSON)');
    expect(message).toContain('link compartilhado');
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(checklistState.answers()).toEqual({});
    expect(feedbackMock.success).toHaveBeenCalledWith(
      'Novo preenchimento iniciado na edição Completa. Escolha um modo para começar.',
      expect.objectContaining({ actionLabel: 'OK' }),
    );
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
  });

  // Cenário: "Iniciar novo na Mínima" com a Completa em uso.
  // Objetivo: confirma a substituição e inicia com versionType 0 (regra do 0).
  it('should start new on the Minimal edition from a Complete checklist', async () => {
    // Arrange
    await useComplete();
    const session = jest.spyOn(TestBed.inject(ChecklistSessionService), 'startNew');

    // Act
    await click(MINIMAL, 'startNew');

    // Assert
    const { message } = confirmSpy.mock.calls[0][0] as { message: string };
    expect(message).toContain('um novo começa na edição Mínima');
    expect(session).toHaveBeenCalledWith(0);
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(trackSpy).toHaveBeenCalledWith('dashboard_checklist_edition_started', {
      edition: MINIMAL,
    });
  });

  // Cenário: "Iniciar novo" no cartão em uso e confirmação recusada.
  // Objetivo: nada é anunciado nem navegado.
  it('should neither toast nor navigate when start new is cancelled', async () => {
    // Arrange
    await answerShared();
    confirmSpy.mockReturnValueOnce(of(false));

    // Act
    await click(MINIMAL, 'startNew');

    // Assert
    expect(Object.keys(checklistState.answers())).toEqual([EDITION_SHARED_ITEM_ID]);
    expect(feedbackMock.success).not.toHaveBeenCalled();
    expect(feedbackMock.error).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: o início do novo preenchimento falha.
  // Objetivo: aviso de erro, sem navegar.
  it('should show an error when starting new fails', async () => {
    // Arrange
    await answerShared();
    jest
      .spyOn(TestBed.inject(ChecklistSessionService), 'startNewWithConfirmation')
      .mockResolvedValue('failed');

    // Act
    await click(COMPLETE, 'startNew');

    // Assert
    expect(feedbackMock.error).toHaveBeenCalledWith(
      'Não foi possível iniciar um novo preenchimento. Tente novamente.',
      expect.objectContaining({ actionLabel: 'OK' }),
    );
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: leitura em voz alta ligada, com progresso.
  // Objetivo: o cartão em uso lê edição e progresso, e a seção lê os dois cartões.
  it('should read the edition and the progress aloud', async () => {
    // Arrange
    await answerShared();
    const accessibility = TestBed.inject(AccessibilityService);
    const speak = jest.spyOn(accessibility, 'speak').mockImplementation(() => undefined);
    accessibility.toggleReadAloudIcons();
    fixture.detectChanges();

    // Act
    host()
      .querySelector<HTMLElement>('[data-testid="dashboard-read-checklist-edition-0"]')!
      .click();
    host().querySelector<HTMLElement>('[data-testid="dashboard-read-checklists-section"]')!.click();

    // Assert
    expect(speak.mock.calls[0][0]).toContain('Checklist Mínimo');
    expect(speak.mock.calls[0][0]).toContain('Em uso. 1 de 1 respondidas');
    expect(speak.mock.calls[1][0]).toContain('Checklist Completo');
  });

  // Cenário: conteúdo só parcial (texto, sem escala) no checklist Mínimo.
  // Objetivo: o cartão atual mostra "Continuar" e começar a outra edição pede confirmação; recusar mantém o conteúdo.
  it('should treat partial content as progress and confirm before discarding it', async () => {
    // Arrange
    checklistState.setItemAnswer(EDITION_SHARED_ITEM_ID, { customText: 'nota' });
    await render();
    confirmSpy.mockReturnValueOnce(of(false));

    // Act
    await click(COMPLETE, 'startNew');

    // Assert
    expect(actionsOf(MINIMAL)).toEqual(['continue', 'startNew']);
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(Object.keys(checklistState.answers())).toEqual([EDITION_SHARED_ITEM_ID]);
  });

  // Cenário: só pré-preenchimento do perfil.
  // Objetivo: os cartões seguem com "Começar" e a outra edição começa sem diálogo.
  it('should start the other edition without confirmation when there is only prefill', async () => {
    // Arrange
    checklistState.applyPrefill({
      [EDITION_SHARED_ITEM_ID]: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      },
    });
    await render();
    const actionsBefore = actionsOf(MINIMAL);

    // Act
    await click(COMPLETE, 'start');

    // Assert
    expect(actionsBefore).toEqual(['start']);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(checklistState.versionType()).toBe(COMPLETE);
  });

  // Cenário: sincronização em erro e "Começar" na Completa.
  // Objetivo: mostrar erro sem iniciar novo nem navegar.
  it('should refuse to start the other edition while the sync is failing', async () => {
    // Arrange
    TestBed.inject(ChecklistCloudAutosaveService)['syncErrorSignal'].set(true);
    const startNew = jest.spyOn(TestBed.inject(ChecklistSessionService), 'startNew');

    // Act
    await click(COMPLETE, 'start');

    // Assert
    expect(feedbackMock.error).toHaveBeenCalledWith(
      'Não foi possível sincronizar com sua conta. Recarregue a página antes de iniciar um novo preenchimento.',
      expect.objectContaining({ actionLabel: 'OK' }),
    );
    expect(startNew).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: restauração do salvamento ainda pendente e depois concluída.
  // Objetivo: todos os botões desabilitados enquanto espera e habilitados depois.
  it('should disable every button until the restore finishes', async () => {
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
    const buttons = (): HTMLButtonElement[] =>
      Array.from(host().querySelectorAll<HTMLButtonElement>('button[data-action]'));
    const disabledWhilePending = buttons().map((item) => item.disabled);

    // Act
    finishRestore(false);
    await render();

    // Assert
    expect(disabledWhilePending).toEqual([true, true]);
    expect(buttons().map((item) => item.disabled)).toEqual([false, false]);
  });

  // Cenário: o catálogo da edição atual não carrega.
  // Objetivo: "Começar" da outra edição desabilitado, o da atual habilitado e o texto explicativo nos cartões.
  it('should block the other edition and explain when the schema fails to load', async () => {
    // Arrange
    const adapter = buildEditionCatalogAdapter();
    const load = adapter.load.bind(adapter);
    adapter.load = (request) =>
      request.versionType === COMPLETE ? load(request) : throwError(() => new Error('offline'));

    // Act
    await setup({ adapter });

    // Assert
    expect(button(COMPLETE, 'start').disabled).toBe(true);
    expect(button(MINIMAL, 'start').disabled).toBe(false);
    expect(card(MINIMAL)!.textContent).toContain(
      'Não foi possível carregar seu preenchimento. Recarregue a página.',
    );
  });

  // Cenário: só a Mínima oferecida e checklist Completo em uso.
  // Objetivo: o único cartão oferece apenas "Iniciar novo na Mínima".
  it('should only offer a new Minimal checklist when offered is [0] and Complete is in use', async () => {
    // Arrange
    await setup({ offered: [0] });

    // Act
    await useComplete();

    // Assert
    expect(card(COMPLETE)).toBeNull();
    expect(actionsOf(MINIMAL)).toEqual(['startNew']);
    expect(button(MINIMAL, 'startNew').textContent).toContain('Iniciar novo na Mínima');
  });

  // Cenário: diálogo de confirmação aberto pelo botão e depois cancelado.
  // Objetivo: o botão segue habilitado e focado, e um segundo clique não abre outro diálogo.
  it('should keep the button enabled and focused while the dialog is open', async () => {
    // Arrange
    await answerShared();
    const answer = new Subject<boolean>();
    confirmSpy.mockReturnValue(answer);
    const trigger = button(MINIMAL, 'startNew');
    trigger.focus();

    // Act
    trigger.click();
    await render();
    trigger.click();
    answer.next(false);
    await render();

    // Assert
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(trigger.disabled).toBe(false);
    expect(document.activeElement).toBe(trigger);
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

    checklistState.setItemAnswer(EDITION_SHARED_ITEM_ID, {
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
});
