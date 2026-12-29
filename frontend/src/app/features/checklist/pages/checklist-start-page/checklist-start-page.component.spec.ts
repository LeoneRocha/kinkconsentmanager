import { ChecklistCloudAutosaveService } from '../../../../core/services/checklist-cloud-autosave.service';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { ChecklistSchema } from '../../../../core/models';
import {
  ChecklistCatalogRequest,
  DEFAULT_CHECKLIST_CATALOG_REQUEST,
} from '../../../../core/repositories';
import {
  API_BASE_URL,
  AuthService,
  ChecklistAutosaveService,
  ChecklistStateService,
  UiFeedbackHostService,
  ChecklistCatalogService,
  ChecklistSessionService,
  TelemetryService,
} from '../../../../core/services';
import { ChecklistStartPageComponent } from './checklist-start-page.component';
import { ChecklistLocalAutosaveService } from '../../../../core/services/checklist-local-autosave.service';
import { settle } from '../../../../core/testing/settle';
import { buildGroup } from '../../../../core/testing/checklist-schema.fixtures';
import {
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
} from '../../../../core/models/enums';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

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
      id: 'grp_safety',
      order: 1,
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: [
        { id: 'item_safeword', type: ChecklistQuestionType.SingleChoice, options: ['opt_traffic'] },
      ],
    }),
  ],
};

describe('ChecklistStartPageComponent', () => {
  let fixture: ComponentFixture<ChecklistStartPageComponent>;
  let checklistState: ChecklistStateService;
  let autosaveService: ChecklistAutosaveService;
  let feedbackHost: UiFeedbackHostService;
  let router: Router;
  let httpMock: HttpTestingController;
  let getChecklistSchemaMock: jest.Mock<
    Observable<ChecklistSchema>,
    [request?: ChecklistCatalogRequest]
  >;

  const setup = async (
    schemaFactory: () => Observable<ChecklistSchema> = () => of(MOCK_SCHEMA),
    options?: { authenticated?: boolean },
  ): Promise<void> => {
    getChecklistSchemaMock = jest.fn(schemaFactory);

    await TestBed.configureTestingModule({
      imports: [ChecklistStartPageComponent],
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
            current: signal<ChecklistSchema | null>(null),
            activate: jest.fn(),
            isEditionReady: jest.fn(() => true),
            ensureEditionActive: jest.fn(() => Promise.resolve()),
          },
        },
      ],
    }).compileComponents();
    clearBrowserStorage();

    httpMock = TestBed.inject(HttpTestingController);
    if (options?.authenticated) {
      const authService = TestBed.inject(AuthService);
      authService.login({ loginOrEmail: 'user.kink', password: 'Strong@123' }).subscribe();
      httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          user: {
            id: 2,
            login: 'user.kink',
            isActive: true,
            createdAt: '2026-01-01T00:00:00Z',
            lastLoginAt: null,
          },
          accessToken: 'jwt-start-token',
          expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
        },
      });
    }

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        backToDashboard: 'Voltar ao Dashboard',
        loadingSchema: 'Carregando...',
        loadingError: 'Erro ao carregar checklist.',
        retry: 'Tentar novamente',
        fullMode: 'Visão Completa',
        quickFillButton: 'Preenchimento Rápido',
        importJson: 'Importar JSON',
        importSuccess: 'Rascunho JSON importado e restaurado com sucesso.',
        importSavingToAccount: 'Suas respostas voltaram e ainda estão sendo salvas na sua conta.',
        importErrorInvalidJson: 'Arquivo inválido.',
        importErrorIncompatibleVersion: 'Versão do schema incompatível.',
        notificationOkAction: 'OK',
        modePickerExistingProgress: 'Progresso salvo neste aparelho',
        modePickerExistingOnlineProgress: 'Progresso salvo na sua conta',
        modePickerContinueButton: 'Continuar neste modo',
      },
    });
    translate.use('pt-BR');

    checklistState = TestBed.inject(ChecklistStateService);
    autosaveService = TestBed.inject(ChecklistAutosaveService);
    feedbackHost = TestBed.inject(UiFeedbackHostService);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ChecklistStartPageComponent);
    await fixture.whenStable();
    httpMock
      .match((req) => req.url.endsWith('/api/v1/profile'))
      .forEach((req) => req.flush(null, { status: 404, statusText: 'Not Found' }));
    await render();
  };

  /** Espera a restauração do salvamento e as ações assíncronas. */
  const render = async (): Promise<void> => {
    await fixture.whenStable();
    await settle();
    await fixture.whenStable();
  };

  /** Marca um checklist no passo 1, para o passo 2 abrir. */
  const chooseChecklist = async (): Promise<void> => {
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[data-edition]')!
      .click();
    await render();
  };

  afterEach(() => {
    feedbackHost?.dismissAll();
    autosaveService?.stop();
    httpMock?.verify();
    fixture?.destroy();
    clearBrowserStorage();
    TestBed.resetTestingModule();
    jest.restoreAllMocks();
  });

  // Cenário: Erro ao carregar schema na rota `/checklist` e recuperação via Retry.
  // Objetivo: Exibir alerta de erro e renderizar o seletor de modos após nova tentativa bem-sucedida.
  it('should display error alert on schema load failure and recover on retry', async () => {
    let isOffline = true;
    await setup(() => (isOffline ? throwError(() => new Error('Failed')) : of(MOCK_SCHEMA)));

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.checklist-start__error')).not.toBeNull();

    const callsBeforeRetry = getChecklistSchemaMock.mock.calls.length;
    isOffline = false;
    hostEl.querySelector<HTMLButtonElement>('.checklist-start__retry-btn')?.click();
    await fixture.whenStable();

    expect(getChecklistSchemaMock).toHaveBeenCalledTimes(callsBeforeRetry + 1);
    expect(getChecklistSchemaMock).toHaveBeenLastCalledWith(DEFAULT_CHECKLIST_CATALOG_REQUEST);
    expect(hostEl.querySelector('.checklist-start__error')).toBeNull();
    expect(hostEl.querySelector('app-checklist-mode-selector')).not.toBeNull();
  });

  // Cenário: Escolha do modo de preenchimento na rota `/checklist`.
  // Objetivo: Confirmar viewMode no estado, omitir botão redundante de Dashboard e navegar para `/checklist/fill`.
  it('should confirm selected mode and navigate to /checklist/fill without a dashboard back button', async () => {
    await setup();
    await chooseChecklist();
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(hostEl.querySelector('button[data-action="back-to-dashboard"]')).toBeNull();

    hostEl.querySelector<HTMLElement>('[data-start-mode="classic"]')?.click();
    await render();
    expect(checklistState.viewMode()).toBe('classic');
    expect(checklistState.hasConfirmedStartMode()).toBe(true);
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: Usuário só quer entrar e preencher, sem escolher um modo no carrossel.
  // Objetivo: O atalho clássico confirma o modo clássico e abre `/checklist/fill`.
  it('should start classic fill from the quick-start button', async () => {
    await setup();
    await chooseChecklist();
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(hostEl.querySelector('.mode-selector__modes-title')?.textContent).toContain(
      'Modos de preenchimento',
    );
    hostEl.querySelector<HTMLButtonElement>('[data-action="quick-start"]')?.click();
    await render();

    expect(checklistState.viewMode()).toBe('classic');
    expect(checklistState.hasConfirmedStartMode()).toBe(true);
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: Usuário com o checklist concluído volta para `/checklist`.
  // Objetivo: O botão principal abre `/checklist/export`.
  it('should navigate to /checklist/export from the completed quick-start card', async () => {
    // Arrange
    await setup();
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    await fixture.whenStable();
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    hostEl.querySelector<HTMLButtonElement>('[data-action="quick-start-export"]')!.click();

    // Assert
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'export']);
  });

  // Cenário: Importação de JSON válido vs inválido na tela inicial `/checklist`.
  // Objetivo: Permanecer em `/checklist` com erro quando JSON inválido e navegar para `/checklist/fill` ao restaurar JSON válido.
  it('should stay on /checklist on invalid JSON import and navigate to /checklist/fill on valid JSON import', async () => {
    await setup();
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const errorSpy = jest.spyOn(feedbackHost, 'error');
    const successSpy = jest.spyOn(feedbackHost, 'success');
    const hostEl = fixture.nativeElement as HTMLElement;
    const fileInput = hostEl.querySelector<HTMLInputElement>(
      'app-checklist-mode-selector input[type="file"]',
    )!;

    const createFile = (content: string, name: string): File => {
      const file = new File([content], name, { type: 'application/json' });
      Object.defineProperty(file, 'text', {
        value: () => Promise.resolve(content),
        configurable: true,
      });
      return file;
    };

    const invalidFile = createFile('{invalid', 'bad.json');
    Object.defineProperty(fileInput, 'files', {
      value: { 0: invalidFile, length: 1, item: (i: number) => (i === 0 ? invalidFile : null) },
      configurable: true,
    });
    fileInput.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Arquivo inválido.'),
      expect.objectContaining({ actionLabel: 'OK', duration: 5000 }),
    );
    expect(navigateSpy).not.toHaveBeenCalled();

    const validFile = createFile(
      JSON.stringify({
        schemaVersion: '1.0.0',
        exportedAt: '2026-11-25T00:00:00.000Z',
        language: 'pt-BR',
        answers: { item_safeword: { selectedOption: 'opt_traffic' } },
      }),
      'draft.json',
    );
    Object.defineProperty(fileInput, 'files', {
      value: { 0: validFile, length: 1, item: (i: number) => (i === 0 ? validFile : null) },
      configurable: true,
    });
    fileInput.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    // A importação espera a gravação (cifrada, fora do controle do `whenStable`) antes de navegar.
    for (let attempt = 0; attempt < 50 && navigateSpy.mock.calls.length === 0; attempt += 1) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }

    expect(checklistState.answers()['item_safeword']).toEqual({ selectedOption: 'opt_traffic' });
    expect(checklistState.hasConfirmedStartMode()).toBe(true);
    expect(successSpy).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: logado, a consulta à conta falha ou o registro dela não pode ser lido.
  // Objetivo: o passo de restaurar backup continua oculto, para não substituir o que a tela não mostrou.
  it.each([
    ['the account lookup fails', '', 500],
    ['the account record is unreadable', '{"item_safeword":', 200],
  ])('should hide the backup restore when %s', async (_label, answersJson, status) => {
    // Arrange
    await setup(() => of(MOCK_SCHEMA), { authenticated: true });
    const request = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');

    // Act
    if (status === 200) {
      request.flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          id: 1,
          schemaVersion: '1.0.0',
          language: 'pt-BR',
          answersJson,
          version: 1,
          clientUpdatedAtUtc: '2026-12-22T12:00:00.000Z',
          createdAt: '2026-12-22T12:00:00.000Z',
          updatedAt: '2026-12-22T12:00:00.000Z',
        },
      });
    } else {
      request.flush({}, { status, statusText: 'Server Error' });
    }
    await render();

    // Assert
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-action="import-json"]'),
    ).toBeNull();
  });

  // Cenário: outra ação da tela (Continuar, Iniciar novo) está em curso quando um arquivo é escolhido.
  // Objetivo: a importação usa a mesma trava e não corre junto.
  it('should not import while another screen action is running', async () => {
    // Arrange
    await setup();
    const importSpy = jest.spyOn(TestBed.inject(ChecklistSessionService), 'importDraft');
    let release!: () => void;
    const running = fixture.componentInstance['flow'].runExclusive(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    const file = new File(['{}'], 'draft.json', { type: 'application/json' });

    // Act
    await fixture.componentInstance['onImportJsonFile'](file);
    release();
    await running;

    // Assert
    expect(importSpy).not.toHaveBeenCalled();
  });

  // Cenário: visitante importa e a gravação no aparelho falha.
  // Objetivo: aviso de falha no lugar do sucesso.
  it('should report a guest save failure instead of success after importing', async () => {
    // Arrange
    await setup();
    jest
      .spyOn(TestBed.inject(ChecklistLocalAutosaveService), 'save')
      .mockResolvedValue({ saved: false, savedAt: null });
    const successSpy = jest.spyOn(feedbackHost, 'success');
    const errorSpy = jest.spyOn(feedbackHost, 'error');
    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const content = JSON.stringify({
      schemaVersion: '1.0.0',
      exportedAt: '2026-11-25T00:00:00.000Z',
      language: 'pt-BR',
      answers: { item_safeword: { selectedOption: 'opt_traffic' } },
    });
    const file = new File([content], 'draft.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: () => Promise.resolve(content) });
    await render();

    // Act
    await fixture.componentInstance['onImportJsonFile'](file);

    // Assert
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('não foi possível salvá-las neste aparelho'),
      expect.objectContaining({ duration: 6000 }),
    );
    expect(successSpy).not.toHaveBeenCalled();
  });

  // Cenário: backup de uma versão de schema incompatível escolhido na tela de início.
  // Objetivo: aviso próprio de versão, respostas atuais preservadas e sem navegação.
  it('should warn about an incompatible schema version and keep the current answers', async () => {
    // Arrange
    await setup();
    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    const errorSpy = jest.spyOn(feedbackHost, 'error');
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const content = JSON.stringify({
      schemaVersion: '4.0',
      exportedAt: '2026-11-22T18:30:00.000Z',
      language: 'pt-BR',
      answers: {},
    });
    const file = new File([content], 'v4.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: () => Promise.resolve(content) });
    const fileInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'app-checklist-mode-selector input[type="file"]',
    )!;
    Object.defineProperty(fileInput, 'files', {
      value: { 0: file, length: 1, item: (i: number) => (i === 0 ? file : null) },
      configurable: true,
    });

    // Act
    fileInput.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    // Assert
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Versão do schema incompatível.'),
      expect.objectContaining({ actionLabel: 'OK', duration: 5000 }),
    );
    expect(checklistState.answers()['item_safeword']).toEqual({ selectedOption: 'opt_traffic' });
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: Importação de JSON válido que a sessão cancela (confirmação de subida) ou recusa (regra de edições).
  // Objetivo: Nada muda: sem autosave, sem toast de sucesso, sem telemetria de importação e sem navegação.
  it.each(['cancelled', 'refused', 'discarded'] as const)(
    'should not save, toast, track nor navigate when the session %s the import',
    async (outcome) => {
      // Arrange
      await setup();
      const importSpy = jest
        .spyOn(TestBed.inject(ChecklistSessionService), 'importDraft')
        .mockResolvedValue(outcome);
      const saveNowSpy = jest.spyOn(autosaveService, 'saveNow');
      const successSpy = jest.spyOn(feedbackHost, 'success');
      const trackSpy = jest.spyOn(TestBed.inject(TelemetryService), 'trackEvent');
      const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
      const content = JSON.stringify({
        schemaVersion: '1.0.0',
        exportedAt: '2026-11-25T00:00:00.000Z',
        language: 'pt-BR',
        answers: { item_safeword: { selectedOption: 'opt_traffic' } },
      });
      const file = new File([content], 'draft.json', { type: 'application/json' });
      Object.defineProperty(file, 'text', { value: () => Promise.resolve(content) });
      const fileInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        'app-checklist-mode-selector input[type="file"]',
      )!;
      Object.defineProperty(fileInput, 'files', {
        value: { 0: file, length: 1, item: (i: number) => (i === 0 ? file : null) },
        configurable: true,
      });

      // Act
      fileInput.dispatchEvent(new Event('change'));
      await fixture.whenStable();

      // Assert
      expect(importSpy).toHaveBeenCalledTimes(1);
      expect(saveNowSpy).not.toHaveBeenCalled();
      expect(successSpy).not.toHaveBeenCalled();
      expect(trackSpy).not.toHaveBeenCalledWith('checklist_json_imported', expect.anything());
      expect(navigateSpy).not.toHaveBeenCalled();
      expect(checklistState.hasConfirmedStartMode()).toBe(false);
    },
  );

  // Cenário: a importação termina, mas o envio à conta falhou.
  // Objetivo: aviso da falha em vez do sucesso; o preenchimento abre com as respostas em memória.
  it('should report the save failure instead of success after importing', async () => {
    // Arrange
    await setup(() => of(MOCK_SCHEMA), { authenticated: true });
    jest
      .spyOn(TestBed.inject(ChecklistSessionService), 'importDraft')
      .mockResolvedValue('imported');
    TestBed.inject(ChecklistCloudAutosaveService)['syncErrorSignal'].set(true);
    const successSpy = jest.spyOn(feedbackHost, 'success');
    const errorSpy = jest.spyOn(feedbackHost, 'error');
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const content = JSON.stringify({
      schemaVersion: '1.0.0',
      exportedAt: '2026-11-25T00:00:00.000Z',
      language: 'pt-BR',
      answers: { item_safeword: { selectedOption: 'opt_traffic' } },
    });
    const file = new File([content], 'draft.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: () => Promise.resolve(content) });

    httpMock
      .expectOne('https://api.example.test/api/v1/checklists/current')
      .flush({}, { status: 500, statusText: 'Server Error' });
    await render();

    // Act
    await fixture.componentInstance['onImportJsonFile'](file);

    // Assert
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Não foi possível salvar on-line'),
      expect.objectContaining({ duration: 6000 }),
    );
    expect(successSpy).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalled();
  });

  // Cenário: a importação libera a tela com o envio à conta ainda em curso, ou já confirmado.
  // Objetivo: aviso neutro enquanto a conta não confirmou; sucesso quando a gravação terminou.
  it.each([
    ['still being sent', true],
    ['confirmed', false],
  ])('should report the import as %s', async (_label, isSaving) => {
    // Arrange
    await setup(() => of(MOCK_SCHEMA), { authenticated: true });
    jest
      .spyOn(TestBed.inject(ChecklistSessionService), 'importDraft')
      .mockResolvedValue('imported');
    const successSpy = jest.spyOn(feedbackHost, 'success');
    const infoSpy = jest.spyOn(feedbackHost, 'info');
    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const content = JSON.stringify({
      schemaVersion: '1.0.0',
      exportedAt: '2026-11-25T00:00:00.000Z',
      language: 'pt-BR',
      answers: { item_safeword: { selectedOption: 'opt_traffic' } },
    });
    const file = new File([content], 'draft.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: () => Promise.resolve(content) });
    httpMock
      .expectOne('https://api.example.test/api/v1/checklists/current')
      .flush({}, { status: 500, statusText: 'Server Error' });
    await render();
    autosaveService['isSavingSignal'].set(isSaving);

    // Act
    await fixture.componentInstance['onImportJsonFile'](file);

    // Assert
    const [expected, other] = isSaving ? [infoSpy, successSpy] : [successSpy, infoSpy];
    expect(expected).toHaveBeenCalledWith(
      expect.stringContaining(
        isSaving ? 'ainda estão sendo salvas' : 'importado e restaurado com sucesso',
      ),
      expect.objectContaining({ actionLabel: 'OK' }),
    );
    expect(other).not.toHaveBeenCalled();
  });

  // Cenário: Usuário autenticado acessa /checklist ("Como você prefere preencher o checklist?") com dados salvos em UserKinkCheclists.
  // Objetivo: Hidratar respostas on-line, exibir "Progresso salvo na sua conta" e todos os 4 botões com "Continuar neste modo".
  it('should hydrate online checklist on /checklist when authenticated and display the completed banner with review and export actions', async () => {
    await setup(() => of(MOCK_SCHEMA), { authenticated: true });

    const restorePromise = autosaveService.restoreFromAutosave();
    const getReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(getReq.request.method).toBe('GET');
    getReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 1,
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_safeword":{"selectedOption":"opt_traffic"}}',
        clientUpdatedAtUtc: '2026-11-27T15:00:00.000Z',
        version: 2,
        createdAt: '2026-11-27T14:00:00.000Z',
        updatedAt: '2026-11-27T15:00:00.000Z',
      },
    });
    const restored = await restorePromise;
    expect(restored).toBe(true);
    await render();

    expect(checklistState.answeredItemsCount()).toBe(1);

    const hostEl = fixture.nativeElement as HTMLElement;
    const banner = hostEl.querySelector('.mode-selector__saved-banner');
    expect(banner?.textContent).toContain('Checklist concluído');
    expect(banner?.textContent).toContain('1 / 1 (100%)');

    const continueCtas = hostEl.querySelectorAll(
      '.mode-selector__card .mode-selector__actions .mode-selector__cta:not([data-action="start-new-checklist"])',
    );
    const startNewCtas = hostEl.querySelectorAll('[data-action="start-new-checklist"]');
    expect(continueCtas).toHaveLength(4);
    expect(startNewCtas).toHaveLength(5);
    expect(hostEl.querySelector('[data-action="quick-start"]')?.textContent).toContain(
      'Revisar respostas',
    );
    expect(hostEl.querySelector('[data-action="quick-start-export"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-quick-start-new]')?.textContent).toContain('Iniciar novo');
    continueCtas.forEach((cta) => {
      expect(cta.textContent).toContain('Continuar neste modo');
    });
    startNewCtas.forEach((cta) => {
      expect(cta.textContent).toContain('Iniciar novo');
    });
  });

  // Cenário: "Iniciar novo" na escolha de modo com um checklist da Completa e, depois, da Mínima (0).
  // Objetivo: o novo preenchimento mantém a edição em uso, sem rebaixar a Completa.
  it.each([ChecklistVersionType.Complete, ChecklistVersionType.Minimal])(
    'should start new keeping the edition in use (%s)',
    async (versionType) => {
      // Arrange
      await setup(() => of(MOCK_SCHEMA));
      const startNew = jest
        .spyOn(TestBed.inject(ChecklistSessionService), 'startNewWithConfirmation')
        .mockResolvedValue('cancelled');
      checklistState.setVersionType(versionType);

      // Act
      fixture.componentInstance['onStartNewChecklist']('classic');
      await render();

      // Assert
      expect(startNew).toHaveBeenCalledWith(versionType);
    },
  );

  // Cenário: "Iniciar novo" na escolha de modo com a sincronização em erro.
  // Objetivo: recusar com o aviso próprio de sincronização, sem iniciar nem navegar.
  it('should refuse start new with the sync warning while the sync is failing', async () => {
    // Arrange
    await setup(() => of(MOCK_SCHEMA));
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      { ui: { checklistStartNewSyncError: 'Falha de sincronização.' } },
      true,
    );
    TestBed.inject(ChecklistCloudAutosaveService)['syncErrorSignal'].set(true);
    const errorSpy = jest.spyOn(feedbackHost, 'error').mockReturnValue();
    const startNew = jest.spyOn(TestBed.inject(ChecklistSessionService), 'startNew');
    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    // Act
    fixture.componentInstance['onStartNewChecklist']('classic');
    await render();

    // Assert
    expect(errorSpy).toHaveBeenCalledWith(
      'Falha de sincronização.',
      expect.objectContaining({ actionLabel: 'OK' }),
    );
    expect(startNew).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
