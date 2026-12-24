import { BreakpointObserver } from '@angular/cdk/layout';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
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
import { CHECKLIST_CATALOG_ADAPTERS } from '../../../../core/repositories';
import {
  AccessibilityService,
  API_BASE_URL,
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
import { ChecklistStartPageComponent } from './checklist-start-page.component';

const MINIMAL = ChecklistVersionType.Minimal;
const COMPLETE = ChecklistVersionType.Complete;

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
    const offered = options.offered ?? [0, 1];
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
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.classList.remove('app-read-aloud-icons');
    confirmSpy = jest.fn(() => of(true));
    feedbackMock = { success: jest.fn(), error: jest.fn(), confirm: confirmSpy };
    await setup();
  });

  afterEach(() => {
    TestBed.inject(ChecklistAutosaveService).stop();
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: tela de início sem checklist em andamento.
  // Objetivo: nada marcado; o passo 2 mostra só o título e a dica, e o backup continua visível.
  it('should keep step 2 closed until a checklist is chosen', () => {
    // Assert
    expect(host().querySelectorAll('button[data-edition]')).toHaveLength(2);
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
      'Para usar a Mínima, é preciso iniciar um novo preenchimento. Pedimos sua confirmação antes.',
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
    expect(card(COMPLETE)!.textContent).toContain(
      'Suas respostas são mantidas. A mudança é só de ida: depois, não é possível voltar para a Mínima.',
    );
    expect(express().textContent?.trim()).toBe('Começar no Modo Clássico');
    expect(host().querySelector('[data-action="start-new-checklist"]')).toBeNull();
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
});
