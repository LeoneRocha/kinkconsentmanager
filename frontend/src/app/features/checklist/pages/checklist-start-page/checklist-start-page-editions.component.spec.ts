import { ChecklistViewMode } from '../../../../core/models';
import { BreakpointObserver } from '@angular/cdk/layout';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import uiBehaviorJson from '../../../../core/config/ui-behavior.json';
import {
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../../core/models/enums';
import {
  CHECKLIST_CATALOG_ADAPTERS,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../../../../core/repositories';
import {
  AccessibilityService,
  API_BASE_URL,
  ChecklistAutosaveService,
  ChecklistSessionService,
  ChecklistStateService,
  TelemetryService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { StorageScopeService } from '../../../../core/storage/storage-scope.service';
import { ChecklistCloudAutosaveService } from '../../../../core/services/checklist-cloud-autosave.service';
import { ChecklistLocalAutosaveService } from '../../../../core/services/checklist-local-autosave.service';
import {
  buildEditionCatalogAdapter,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  EDITION_SHARED_ITEM_ID,
} from '../../../../core/testing/checklist-schema.fixtures';
import { loadLocaleBundle } from '../../../../core/testing/i18n-bundles.fixtures';
import { settle } from '../../../../core/testing/settle';
import { ChecklistStartPageComponent } from './checklist-start-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

const MINIMAL = ChecklistVersionType.Minimal;
const COMPLETE = ChecklistVersionType.Complete;
const SIMPLIFIED = ChecklistVersionType.Simplified;

describe('ChecklistStartPageComponent editions', () => {
  let fixture: ComponentFixture<ChecklistStartPageComponent>;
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
    readonly isHandset?: boolean;
  }

  async function setup(options: SetupOptions = {}): Promise<void> {
    const offered = options.offered ?? [0, 4, 1];
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [ChecklistStartPageComponent],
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
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: options.isHandset === true }) },
        },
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
    fixture = TestBed.createComponent(ChecklistStartPageComponent);
    await render();
  }

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const card = (edition: ChecklistVersionType): HTMLButtonElement | null =>
    host().querySelector<HTMLButtonElement>(`button[data-edition="${edition}"]`);
  const express = (): HTMLButtonElement =>
    host().querySelector<HTMLButtonElement>('[data-action="quick-start"]')!;

  /** Responde um item como quem preencheu no modo informado. */
  async function answerShared(mode: ChecklistViewMode = 'classic'): Promise<void> {
    checklistState.setViewMode(mode);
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
    checklistState.setViewMode('classic');
    await render();
  }

  async function useSimplified(): Promise<void> {
    await TestBed.inject(ChecklistSessionService).startNew(SIMPLIFIED);
    checklistState.setItemAnswer(EDITION_SHARED_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    checklistState.setViewMode('classic');
    await render();
  }

  async function select(edition: ChecklistVersionType): Promise<void> {
    card(edition)!.click();
    await render();
  }

  async function start(edition: ChecklistVersionType): Promise<void> {
    // Clicar no já marcado desmarcaria.
    if (card(edition)!.getAttribute('aria-pressed') !== 'true') {
      await select(edition);
    }
    express().click();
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
    TestBed.inject(ChecklistAutosaveService).stop();
    httpMock.verify();
    clearBrowserStorage();
    jest.restoreAllMocks();
  });

  // Cenário: tela de início sem checklist em andamento.
  // Objetivo: nada marcado; o passo 2 mostra só o título e a dica, e o backup continua visível.
  it('should keep step 2 closed until a checklist is chosen', () => {
    // Assert
    expect(host().querySelectorAll('button[data-edition]')).toHaveLength(3);
    expect(host().querySelector('[aria-pressed="true"]')).toBeNull();
    expect(card(MINIMAL)!.textContent).toContain(
      '1 perguntas sobre o essencial. Bom para começar.',
    );
    expect(card(COMPLETE)!.textContent).toContain(
      '3 perguntas: práticas básicas, as menos comuns e outras. Para ir mais a fundo e deixar seu checklist completo.',
    );
    expect(host().textContent).toContain('Escolha como preencher');
    expect(host().textContent).toContain(
      'Escolha uma edição acima. Depois, você escolhe como preencher.',
    );
    expect(express()).toBeNull();
    expect(host().querySelector('app-card-carousel')).toBeNull();
    expect(host().querySelector('[data-action="import-json"]')).not.toBeNull();
    expect(host().textContent).not.toContain('Em uso');
  });

  // Cenário: visitante; depois, conta ainda não consultada, consultada, só com pré-preenchimento e com resposta.
  // Objetivo: com conta, o passo 0 só existe depois de ela ser consultada, com ou sem respostas da pessoa.
  it('should offer the backup restore signed out or once the account is checked', async () => {
    // Arrange
    const signedIn = signal(false);
    const accountChecked = signal(false);
    await setup({
      beforeCreate: () =>
        Object.defineProperties(TestBed.inject(ChecklistAutosaveService), {
          isOnlineMode: { value: signedIn.asReadonly() },
          isAccountChecked: { value: accountChecked.asReadonly() },
        }),
    });
    const restore = (): Element | null => host().querySelector('[data-action="import-json"]');
    const badges = (): string[] =>
      [...host().querySelectorAll('.mode-selector__step-badge, .edition-picker__badge')].map(
        (badge) => badge.textContent!.trim(),
      );

    // Assert
    expect(restore()).not.toBeNull();
    expect(badges()).toEqual(['0', '1', '2']);

    // Act & Assert — com conta, ainda sem saber o que há nela (consulta em andamento ou com falha)
    signedIn.set(true);
    await render();
    expect(restore()).toBeNull();
    expect(badges()).toEqual(['1', '2']);

    // Act & Assert — conta sem respostas
    accountChecked.set(true);
    await render();
    expect(restore()).not.toBeNull();
    expect(badges()).toEqual(['0', '1', '2']);

    // Act & Assert — só o pré-preenchimento do perfil não conta como checklist da pessoa
    checklistState.applyPrefill({
      [EDITION_SHARED_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });
    await render();
    expect(restore()).not.toBeNull();

    // Act & Assert — a pessoa já respondeu
    await answerShared();
    expect(restore()).not.toBeNull();
    // Com a edição em uso já marcada, o passo 1 mostra o ícone de concluído no lugar do número.
    expect(badges()).toEqual(['0', '', '2']);

    // Act & Assert — com respostas na tela, mas sem a conta consultada
    accountChecked.set(false);
    await render();
    expect(restore()).toBeNull();
  });

  // Cenário: escolha de um checklist no passo 1, fora do celular.
  // Objetivo: o passo 2 aparece, com anúncio para o leitor de tela e o botão Clássico.
  it('should open step 2 and recommend Classic after choosing', async () => {
    // Act
    await select(MINIMAL);

    // Assert
    expect(card(MINIMAL)!.getAttribute('aria-pressed')).toBe('true');
    expect(host().querySelector('[aria-live="polite"]')?.textContent).toContain(
      'Escolha como preencher',
    );
    expect(host().textContent).toContain('No computador, sugerimos o Modo Clássico.');
    expect(express().textContent?.trim()).toBe('Começar no Modo Clássico');
    expect(host().querySelector('app-card-carousel')).not.toBeNull();
  });

  // Cenário: clicar de novo no cartão marcado e depois trocar de cartão.
  // Objetivo: desmarcar fecha o passo 2 e anuncia a dica; marcar outro reabre.
  it('should toggle the selection off and close step 2', async () => {
    // Arrange
    await select(MINIMAL);

    // Act
    await select(MINIMAL);
    const closed = {
      pressed: host().querySelector('[aria-pressed="true"]'),
      express: express(),
      live: host().querySelector('[aria-live="polite"]')?.textContent?.trim(),
    };
    await select(COMPLETE);

    // Assert
    expect(closed).toEqual({
      pressed: null,
      express: null,
      live: 'Escolha uma edição acima. Depois, você escolhe como preencher.',
    });
    expect(card(COMPLETE)!.getAttribute('aria-pressed')).toBe('true');
    expect(card(MINIMAL)!.getAttribute('aria-pressed')).toBe('false');
    expect(express()).not.toBeNull();
  });

  // Cenário: edição em uso pré-marcada e desmarcada pela pessoa.
  // Objetivo: a pré-seleção pode ser desfeita.
  it('should let the edition in use be unselected', async () => {
    // Arrange
    await useComplete();

    // Act
    await select(COMPLETE);

    // Assert
    expect(host().querySelector('[aria-pressed="true"]')).toBeNull();
    expect(express()).toBeNull();
  });

  // Cenário: nunca começou, já começou e sem seleção.
  // Objetivo: o círculo do passo 2 só fica verde com preenchimento iniciado e edição marcada.
  it('should activate the step 2 badge only with a started checklist and a selection', async () => {
    // Arrange
    const isActive = (): boolean =>
      host().querySelector('.mode-selector__step-badge--active') !== null;

    // Act
    await select(MINIMAL);
    const neverStarted = isActive();
    await answerShared();
    const started = isActive();
    await select(MINIMAL);

    // Assert
    expect([neverStarted, started, isActive()]).toEqual([false, true, false]);
  });

  // Cenário: Mínima em uso com resposta e Completa marcada, no desktop e no celular.
  // Objetivo: oferecer "Migrar" e "Iniciar novo", com o rótulo do dispositivo; fora disso, não.
  it.each<[boolean, string]>([
    [false, 'Migrar e continuar no Modo Clássico'],
    [true, 'Migrar e continuar no Preenchimento Rápido'],
  ])('should offer migrate or start new (handset: %s)', async (isHandset, label) => {
    // Arrange
    await setup({ isHandset });
    await answerShared(isHandset ? 'quick_fill' : 'classic');
    const startNew = (): Element | null =>
      host().querySelector('[data-action="start-new-checklist"]');
    const sameEdition = express().textContent?.trim();

    // Act
    await select(COMPLETE);

    // Assert
    expect(sameEdition).not.toBe(label);
    expect(express().textContent?.trim()).toBe(label);
    expect(startNew()?.textContent?.trim()).toBe('Iniciar novo');
    expect(host().textContent).toContain('A migração é só de ida');
  });

  // Cenário: "Iniciar novo" no lugar de migrar, confirmado.
  // Objetivo: pedir a confirmação e começar do zero já na Completa.
  it('should start a new Complete checklist from the upgrade choice', async () => {
    // Arrange
    await answerShared();
    const startNew = jest.spyOn(
      TestBed.inject(ChecklistSessionService),
      'startNewWithConfirmation',
    );
    await select(COMPLETE);

    // Act
    host().querySelector<HTMLButtonElement>('[data-action="start-new-checklist"]')!.click();
    await render();

    // Assert
    expect(startNew).toHaveBeenCalledWith(COMPLETE);
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(checklistState.answeredItemsCount()).toBe(0);
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: "Iniciar novo" cancelado na confirmação.
  // Objetivo: nada muda.
  it('should keep everything when starting new from the upgrade choice is cancelled', async () => {
    // Arrange
    await answerShared();
    confirmSpy.mockReturnValue(of(false));
    await select(COMPLETE);

    // Act
    host().querySelector<HTMLButtonElement>('[data-action="start-new-checklist"]')!.click();
    await render();

    // Assert
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(checklistState.answeredItemsCount()).toBe(1);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: nunca começou; Completa e depois Mínima marcadas.
  // Objetivo: apresentar a edição e oferecer um só botão, sem falar em migração.
  it.each<[ChecklistVersionType, string]>([
    [COMPLETE, 'A Edição Completa tem 3 perguntas'],
    [MINIMAL, 'A Edição Mínima tem 1 perguntas'],
  ])('should introduce edition %s when nothing was started', async (edition, intro) => {
    // Act
    await select(edition);

    // Assert
    const lead = host().querySelector('[data-testid="mode-selector-lead"]');
    expect(lead?.textContent).toContain(intro);
    expect(host().textContent).not.toContain('A migração é só de ida');
    expect(express().textContent?.trim()).toBe('Começar no Modo Clássico');
    expect(host().querySelector('[data-action="start-new-checklist"]')).toBeNull();
  });

  // Cenário: Mínima em uso com resposta e Completa marcada.
  // Objetivo: o texto de abertura é o da migração, não a apresentação.
  it('should talk about migration instead of introducing when a checklist is in progress', async () => {
    // Arrange
    await answerShared();

    // Act
    await select(COMPLETE);

    // Assert
    const lead = host().querySelector('[data-testid="mode-selector-lead"]');
    expect(lead?.textContent).toContain('A migração é só de ida');
    expect(host().textContent).not.toContain('A Edição Completa tem');
  });

  // Cenário: preenchimento em andamento usado por último em cada modo, no computador.
  // Objetivo: "Continuar" mostra e abre o último modo, não o sugerido pelo aparelho.
  it.each<[ChecklistViewMode, string]>([
    ['classic', 'Continuar no Modo Clássico'],
    ['quick_fill', 'Continuar no Preenchimento Rápido'],
    ['stepper', 'Continuar no Modo Guiado'],
    ['full', 'Continuar na Página Única'],
  ])('should continue in the last used mode %s', async (mode, label) => {
    // Arrange
    await useComplete();
    checklistState.confirmStartMode(mode);
    await render();
    const shown = express().textContent?.trim();

    // Act
    express().click();
    await render();

    // Assert
    expect(shown).toBe(label);
    expect(checklistState.viewMode()).toBe(mode);
    expect(trackSpy).toHaveBeenCalledWith('checklist_mode_selected', {
      mode,
      source: 'mode_selector',
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: Mínima em andamento no modo Guiado e Completa marcada.
  // Objetivo: migrar e continuar no mesmo modo.
  it('should migrate and continue in the last used mode', async () => {
    // Arrange
    await answerShared();
    checklistState.confirmStartMode('stepper');
    await select(COMPLETE);
    const shown = express().textContent?.trim();

    // Act
    express().click();
    await render();

    // Assert
    expect(shown).toBe('Migrar e continuar no Modo Guiado');
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(checklistState.viewMode()).toBe('stepper');
  });

  // Cenário: nada iniciado, com um modo salvo de antes, no celular.
  // Objetivo: seguir o aparelho.
  it('should follow the device when there is no progress', async () => {
    // Arrange
    await setup({ isHandset: true });
    checklistState.setViewMode('full');

    // Act
    await select(MINIMAL);

    // Assert
    expect(express().textContent?.trim()).toBe('Começar no Preenchimento Rápido');
  });

  // Cenário: entrar em cada modo pelo carrossel.
  // Objetivo: o modo fica registrado para o próximo "Continuar".
  it.each<[number, ChecklistViewMode]>([
    [0, 'quick_fill'],
    [1, 'stepper'],
    [2, 'classic'],
    [3, 'full'],
  ])('should record the mode entered from card %s', async (index, mode) => {
    // Arrange
    await select(MINIMAL);

    // Act
    host()
      .querySelectorAll<HTMLButtonElement>('.mode-selector__card .mode-selector__cta')
      [index].click();
    await render();

    // Assert
    expect(checklistState.viewMode()).toBe(mode);
  });

  // Cenário: tela de início no celular.
  // Objetivo: o botão expresso abre o Preenchimento Rápido.
  it('should start Quick Fill from the express button on phones', async () => {
    // Arrange
    await setup({ isHandset: true });
    await select(MINIMAL);
    const label = express().textContent?.trim();

    // Act
    await start(MINIMAL);

    // Assert
    expect(label).toBe('Começar no Preenchimento Rápido');
    expect(checklistState.viewMode()).toBe('quick_fill');
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
    expect(trackSpy).toHaveBeenCalledWith('dashboard_checklist_edition_started', {
      edition: MINIMAL,
    });
  });

  // Cenário: offered [0, 1], sem preenchimento da Simplificada.
  // Objetivo: o cartão da edição 4 não aparece.
  it('should hide the Simplified edition when offered is [0, 1]', async () => {
    // Arrange
    await setup({ offered: [0, 1] });

    // Assert
    expect(card(SIMPLIFIED)).toBeNull();
    expect(host().querySelectorAll('button[data-edition]')).toHaveLength(2);
  });

  // Cenário: offered de teste [0, 4, 1], sem preenchimento.
  // Objetivo: três cartões na ordem configurada, com título e explicação da Simplificada, que lê a contagem do catálogo.
  it('should show three edition cards in the configured order', async () => {
    // Act
    await setup({ offered: [0, 4, 1] });

    // Assert
    const editions = [...host().querySelectorAll('button[data-edition]')].map((button) =>
      button.getAttribute('data-edition'),
    );
    expect(editions).toEqual([String(MINIMAL), String(SIMPLIFIED), String(COMPLETE)]);
    expect(card(SIMPLIFIED)!.textContent).toContain('Edição Simplificada');
    expect(card(SIMPLIFIED)!.textContent).toContain(
      '2 perguntas fáceis de responder: só Sim, Talvez ou Não.',
    );
  });

  // Cenário: Simplificada marcada, catálogo de teste com duas perguntas de escala.
  // Objetivo: a apresentação lê a contagem do catálogo projetado, sem número fixo no código da tela.
  it('should introduce the Simplified edition with the catalog count', async () => {
    // Arrange
    await setup({ offered: [0, 4, 1] });

    // Act
    await select(SIMPLIFIED);

    // Assert
    const lead = host().querySelector('[data-testid="mode-selector-lead"]');
    expect(lead?.textContent).toContain('A Edição Simplificada tem 2 práticas');
    expect(host().textContent).not.toContain('A migração é só de ida');
  });

  // Cenário: offered [0, 1] e Simplificada em uso com resposta.
  // Objetivo: o cartão da edição em uso continua visível e marcado.
  it('should keep the Simplified edition visible when it is in use and not offered', async () => {
    // Arrange
    await setup({ offered: [0, 1] });

    // Act
    await useSimplified();

    // Assert
    expect(card(SIMPLIFIED)).not.toBeNull();
    expect(card(SIMPLIFIED)!.getAttribute('aria-pressed')).toBe('true');
    expect(card(SIMPLIFIED)!.textContent).toContain('Em uso');
  });

  // Cenário: Simplificada em uso e Completa marcada.
  // Objetivo: oferecer migração, como na subida 0→1.
  it('should offer migration from Simplified only to Complete', async () => {
    // Arrange
    await setup({ offered: [0, 4, 1] });
    await useSimplified();

    // Act
    await select(COMPLETE);

    // Assert
    expect(express().textContent?.trim()).toBe('Migrar e continuar no Modo Clássico');
    expect(host().querySelector('[data-action="start-new-checklist"]')).not.toBeNull();
    expect(host().textContent).toContain('A migração é só de ida');
  });

  // Cenário: Simplificada em uso e Mínima marcada; depois Completa em uso e Simplificada marcada.
  // Objetivo: essas trocas não oferecem migração.
  it.each<[() => Promise<void>, ChecklistVersionType]>([
    [() => useSimplified(), MINIMAL],
    [() => useComplete(), SIMPLIFIED],
  ])(
    'should not offer migration when switching to a non-upgrade edition',
    async (start, target) => {
      // Arrange
      await setup({ offered: [0, 4, 1] });
      await start();

      // Act
      await select(target);

      // Assert
      expect(express().textContent?.trim()).not.toContain('Migrar');
      expect(host().textContent).not.toContain('A migração é só de ida');
      expect(card(target)!.textContent).toContain(
        'Para usar esta edição, é preciso iniciar um novo preenchimento. Pedimos sua confirmação antes.',
      );
    },
  );

  // Cenário: `checklistVersions.offered` só com a Mínima (0).
  // Objetivo: a Completa não aparece no passo 1.
  it('should hide the Complete edition when offered is [0]', async () => {
    // Act
    await setup({ offered: [0] });

    // Assert
    expect(card(MINIMAL)).not.toBeNull();
    expect(card(COMPLETE)).toBeNull();
  });

  // Cenário: só a Mínima oferecida e checklist Completo com respostas.
  // Objetivo: a edição em uso continua visível e marcada, para não ficar inacessível.
  it('should keep the edition in use visible even when it is not offered', async () => {
    // Arrange
    await setup({ offered: [0] });

    // Act
    await useComplete();

    // Assert
    expect(card(COMPLETE)!.getAttribute('aria-pressed')).toBe('true');
  });

  // Cenário: Completa marcada sem nenhuma resposta e início pelo botão expresso.
  // Objetivo: define a Completa sem diálogo e abre o preenchimento.
  it('should start the Complete edition without a dialog when there is no content', async () => {
    // Act
    await start(COMPLETE);

    // Assert
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(checklistState.viewMode()).toBe('classic');
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: Completa em uso, com uma de três respostas.
  // Objetivo: ela vem marcada com selo e progresso; continuar não confirma nada.
  it('should preselect the edition in use and continue it', async () => {
    // Arrange
    await useComplete();
    checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await render();
    const label = express().textContent?.trim();
    const checked = card(COMPLETE)!.getAttribute('aria-pressed');
    const text = card(COMPLETE)!.textContent;

    // Act
    express().click();
    await render();

    // Assert
    expect(label).toBe('Continuar no Modo Clássico');
    expect(checked).toBe('true');
    expect(text).toContain('Em uso');
    expect(text).toContain('1 / 3 (33%)');
    expect(card(MINIMAL)!.textContent).toContain(
      'Para usar esta edição, é preciso iniciar um novo preenchimento. Pedimos sua confirmação antes.',
    );
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: outra edição marcada com a Mínima em uso.
  // Objetivo: o passo 2 passa a "Começar", sem progresso nem "Iniciar novo" da edição em uso.
  it('should show a fresh step 2 when another edition is selected', async () => {
    // Arrange
    await answerShared();

    // Act
    await select(COMPLETE);

    // Assert
    expect(host().textContent).toContain('A migração é só de ida');
    expect(express().textContent?.trim()).toBe('Migrar e continuar no Modo Clássico');
    expect(host().querySelector('[data-action="start-new-checklist"]')).not.toBeNull();
    expect(host().querySelector('.mode-selector__saved-banner')).toBeNull();
  });

  // Cenário: Completa marcada com a Mínima em uso e migração confirmada.
  // Objetivo: respostas mantidas, edição Completa e preenchimento aberto, com telemetria só numérica.
  it('should switch to Complete keeping the answers', async () => {
    // Arrange
    await answerShared();

    // Act
    await start(COMPLETE);

    // Assert
    expect(confirmSpy.mock.calls[0][0]).toMatchObject({
      title: 'Migrar para a edição Completa?',
      message:
        'Respostas mantidas: 1. Perguntas novas, ainda sem resposta: 2. Depois não será possível voltar para a Mínima.',
    });
    expect(checklistState.versionType()).toBe(COMPLETE);
    expect(Object.keys(checklistState.answers())).toEqual([EDITION_SHARED_ITEM_ID]);
    expect(trackSpy).toHaveBeenCalledWith('dashboard_checklist_edition_upgraded', {
      from: MINIMAL,
      to: COMPLETE,
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: migração cancelada no diálogo.
  // Objetivo: nada muda nem navega, e o foco fica no botão que abriu.
  it('should change nothing and keep the focus when the switch is cancelled', async () => {
    // Arrange
    await answerShared();
    await select(COMPLETE);
    const answer = new Subject<boolean>();
    confirmSpy.mockReturnValue(answer);
    express().focus();

    // Act
    express().click();
    await render();
    express().click();
    answer.next(false);
    await render();

    // Assert
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(localSaveSpy).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(express());
  });

  // Cenário: migração confirmada, mas o salvamento falha.
  // Objetivo: aviso de erro e edição inalterada.
  it('should keep the Minimal edition when saving the switch fails', async () => {
    // Arrange
    await answerShared();
    localSaveSpy.mockResolvedValue({ saved: false, savedAt: null });

    // Act
    await start(COMPLETE);

    // Assert
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(feedbackMock.error).toHaveBeenCalledWith(
      'Não foi possível mudar a edição. Tente novamente.',
    );
  });

  // Cenário: Mínima (0) marcada com a Completa em uso.
  // Objetivo: confirma a substituição, inicia na Mínima e abre o preenchimento.
  it('should start a new Minimal checklist from a Complete one after confirming', async () => {
    // Arrange
    await useComplete();

    // Act
    await start(MINIMAL);

    // Assert
    const { message } = confirmSpy.mock.calls[0][0] as { message: string };
    expect(message).toContain('um novo começa na edição Mínima');
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(checklistState.answers()).toEqual({});
    expect(feedbackMock.success).toHaveBeenCalledWith(
      'Novo preenchimento iniciado na edição Mínima.',
      expect.objectContaining({ actionLabel: 'OK' }),
    );
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  // Cenário: conteúdo só parcial (texto) na Mínima e a Completa marcada.
  // Objetivo: há conteúdo, então migra com confirmação; recusar mantém tudo.
  it('should treat partial content as progress and confirm before switching', async () => {
    // Arrange
    checklistState.setItemAnswer(EDITION_SHARED_ITEM_ID, { customText: 'nota' });
    await render();
    confirmSpy.mockReturnValueOnce(of(false));

    // Act
    await start(COMPLETE);

    // Assert
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(checklistState.versionType()).toBe(MINIMAL);
    expect(Object.keys(checklistState.answers())).toEqual([EDITION_SHARED_ITEM_ID]);
  });

  // Cenário: só pré-preenchimento do perfil e a Completa marcada.
  // Objetivo: começa sem diálogo.
  it('should start the other edition without confirmation when there is only prefill', async () => {
    // Arrange
    checklistState.applyPrefill({
      [EDITION_SHARED_ITEM_ID]: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      },
    });
    await render();

    // Act
    await start(COMPLETE);

    // Assert
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(checklistState.versionType()).toBe(COMPLETE);
  });

  // Cenário: sincronização em erro e início em outra edição.
  // Objetivo: mostrar o erro sem iniciar novo nem navegar.
  it('should refuse to start the other edition while the sync is failing', async () => {
    // Arrange
    TestBed.inject(ChecklistCloudAutosaveService)['syncErrorSignal'].set(true);
    const startNew = jest.spyOn(TestBed.inject(ChecklistSessionService), 'startNew');

    // Act
    await start(COMPLETE);

    // Assert
    expect(feedbackMock.error).toHaveBeenCalledWith(
      'Não foi possível sincronizar com sua conta. Recarregue a página antes de iniciar um novo preenchimento.',
      expect.objectContaining({ actionLabel: 'OK' }),
    );
    expect(startNew).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  // Cenário: rascunho antigo, sem modo salvo, no computador e no celular.
  // Objetivo: "Continuar" segue a sugestão do aparelho, e não o padrão 'stepper' do estado.
  it.each<[boolean, ChecklistViewMode, string]>([
    [false, 'classic', 'Continuar no Modo Clássico'],
    [true, 'quick_fill', 'Continuar no Preenchimento Rápido'],
  ])(
    'should suggest a mode for a draft without one (handset: %s)',
    async (isHandset, mode, label) => {
      // Arrange
      await setup({ isHandset });
      await TestBed.inject(ChecklistSessionService).startNew(COMPLETE);
      checklistState.restoreFromEncryptedAutosave({
        versionType: COMPLETE,
        answers: {
          [EDITION_COMPLETE_ONLY_ITEM_ID]: { primaryScale: ChecklistScaleLevelType.Enjoy },
        },
      });
      await render();
      const shown = express().textContent?.trim();

      // Act
      express().click();
      await render();

      // Assert
      expect(shown).toBe(label);
      expect(checklistState.viewMode()).toBe(mode);
    },
  );

  // Cenário: migração disponível, olhando os modos do carrossel.
  // Objetivo: os cartões avisam que abrir um modo migra o preenchimento.
  it('should label the carousel modes as migration', async () => {
    // Arrange
    await answerShared();

    // Act
    await select(COMPLETE);

    // Assert
    const stepper = host().querySelector('[data-start-mode="stepper"]');
    expect(stepper?.textContent).toContain('Migrar e continuar neste modo');
    expect(stepper?.textContent).not.toContain('Começar neste modo');
  });

  describe('saved edition choice', () => {
    const preferences = () => TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
    const pressed = (): string | null =>
      host().querySelector('[aria-pressed="true"]')?.getAttribute('data-edition') ?? null;

    // Cenário: marcar a Completa, recarregar, desmarcar e recarregar.
    // Objetivo: a marcação e a desmarcação persistem, sem liberar /checklist/fill.
    it('should remember the marked and the unmarked card without opening the fill route', async () => {
      // Arrange
      await select(COMPLETE);
      const canEnterAfterMark = checklistState.canEnterFillRoute();

      // Act
      await setup();
      const afterReload = pressed();
      const canEnterAfterReload = checklistState.canEnterFillRoute();
      await select(COMPLETE);
      const afterUnmark = pressed();
      await setup();

      // Assert
      expect([canEnterAfterMark, canEnterAfterReload]).toEqual([false, false]);
      expect(afterReload).toBe(String(COMPLETE));
      expect(afterUnmark).toBeNull();
      expect(pressed()).toBeNull();
      expect(preferences().getEditionChoice()).toBeNull();
    });

    // Cenário: Mínima (0) salva no aparelho.
    // Objetivo: o cartão aparece marcado, sem checagem falsy.
    it('should mark the saved Minimal edition', async () => {
      // Arrange
      preferences().saveEditionChoice(MINIMAL);

      // Act
      await setup();

      // Assert
      expect(pressed()).toBe(String(MINIMAL));
    });

    // Cenário: visitante com a Mínima salva e conta com a Completa; a pessoa entra e sai com a tela aberta.
    // Objetivo: o cartão segue o escopo, sem gravar, e um clique já feito continua valendo.
    it('should reread the saved edition when the account changes', async () => {
      // Arrange
      const scope = TestBed.inject(StorageScopeService);
      scope.activate(19);
      preferences().saveEditionChoice(COMPLETE);
      scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
      preferences().saveEditionChoice(MINIMAL);
      await setup();
      const asGuest = pressed();
      const save = jest.spyOn(preferences(), 'saveEditionChoice');

      // Act
      TestBed.inject(StorageScopeService).activate(19);
      await render();
      const asAccount = pressed();
      const savesOnSwitch = save.mock.calls.length;
      await select(MINIMAL);
      TestBed.inject(StorageScopeService).deactivate({
        forgetHint: true,
        keepPreferenceScope: false,
      });
      await render();

      // Assert
      expect([asGuest, asAccount]).toEqual([String(MINIMAL), String(COMPLETE)]);
      expect(savesOnSwitch).toBe(0);
      expect(pressed()).toBe(String(MINIMAL));
    });

    // Cenário: escolha salva de uma edição que deixou de ser oferecida.
    // Objetivo: ignorar e remover.
    it('should discard a saved edition that is not offered', async () => {
      // Arrange
      preferences().saveEditionChoice(COMPLETE);

      // Act
      await setup({ offered: [0] });

      // Assert
      expect(preferences().getEditionChoice()).toBeNull();
      expect(checklistState.versionType()).toBe(MINIMAL);
    });

    // Cenário: respostas na Mínima com a Completa salva como escolha.
    // Objetivo: o cartão segue o preenchimento e nada é alterado.
    it('should follow the filling with answers instead of the saved choice', async () => {
      // Arrange
      preferences().saveEditionChoice(COMPLETE);
      await setup();

      // Act
      await answerShared();

      // Assert
      expect(pressed()).toBe(String(MINIMAL));
      expect(checklistState.versionType()).toBe(MINIMAL);
      expect(confirmSpy).not.toHaveBeenCalled();
    });

    // Cenário: a escolha salva diverge da edição aberta.
    // Objetivo: abrir o preenchimento alinha a escolha.
    it('should align the saved choice when the filling opens', async () => {
      // Arrange
      preferences().saveEditionChoice(MINIMAL);
      await setup();
      await select(COMPLETE);

      // Act
      await start(COMPLETE);

      // Assert
      expect(preferences().getEditionChoice()).toBe(COMPLETE);
      expect(checklistState.versionType()).toBe(COMPLETE);
    });
  });
});
