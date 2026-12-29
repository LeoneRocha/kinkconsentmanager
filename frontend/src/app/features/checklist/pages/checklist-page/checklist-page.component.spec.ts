import { ChecklistVersionType } from '../../../../core/models/enums';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ChecklistSchema, ChecklistViewMode, ItemResponseValue } from '../../../../core/models';
import {
  ChecklistCatalogRequest,
  DEFAULT_CHECKLIST_CATALOG_REQUEST,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../../../../core/repositories';
import {
  API_BASE_URL,
  AccessibilityService,
  AuthService,
  ChecklistAutosaveService,
  ChecklistStateService,
  I18nService,
  UiFeedbackHostService,
  ChecklistCatalogService,
} from '../../../../core/services';
import { StorageScopeService } from '../../../../core/storage/storage-scope.service';
import { ChecklistPageComponent } from './checklist-page.component';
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
      id: ChecklistScaleLevelType.HardLimit,
      order: 1,
      color: '#D32F2F',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-ban',
    },
    {
      id: ChecklistScaleLevelType.SoftLimit,
      order: 2,
      color: '#F57C00',
      contrastColor: '#111827',
      icon: 'pi pi-exclamation-triangle',
    },
    {
      id: ChecklistScaleLevelType.Curious,
      order: 3,
      color: '#FBC02D',
      contrastColor: '#111827',
      icon: 'pi pi-question-circle',
    },
    {
      id: ChecklistScaleLevelType.Enjoy,
      order: 4,
      color: '#388E3C',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-thumbs-up',
    },
    {
      id: ChecklistScaleLevelType.Favorite,
      order: 5,
      color: '#7B1FA2',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-heart-fill',
    },
  ],
  groups: [
    buildGroup({
      id: 'grp_safety',
      order: 1,
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: [
        {
          id: 'item_safeword',
          type: ChecklistQuestionType.SingleChoice,
          options: ['opt_traffic', 'opt_word'],
        },
      ],
    }),
    buildGroup({
      id: 'grp_bondage',
      order: 2,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [{ id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix, dualRole: true }],
    }),
  ],
};

const PT_BR_TRANSLATIONS = {
  ui: {
    title: 'Kink Consent Manager',
    subtitle: 'Checklist de Limites',
    languageLabel: 'Idioma',
    accordionMode: 'Guiado (Accordion)',
    stepperMode: 'Guiado (Passos)',
    fullMode: 'Visão Completa',
    quickFillButton: 'Preenchimento Rápido',
    searchPlaceholder: 'Buscar prática...',
    clearAll: 'Apagar preenchimento',
    clearConfirmTitle: 'Limpar todas as respostas?',
    clearConfirmMessage: 'Todas as marcações serão removidas.',
    confirmYes: 'Sim, limpar',
    confirmNo: 'Cancelar',
    nextCategory: 'Próxima Categoria',
    finishAndExport: 'Finalizar e Exportar',
    noResults: 'Nenhum item encontrado.',
    loadingError: 'Erro ao carregar checklist.',
    retry: 'Tentar novamente',
    progressLabel: 'Progresso',
    otherOptionLabel: 'Outro',
    otherOptionPlaceholder: 'Especifique...',
    notAnswered: 'Não respondido',
    navExport: 'Exportar',
    quickFillTitle: 'Preenchimento Rápido',
    quickFillPrev: 'Anterior',
    quickFillNext: 'Próximo',
    quickFillClearKey: 'Limpar (0)',
    quickFillShortcutHint: 'Use 1-5.',
    quickFillEmpty: 'Sem itens.',
    quickFillClose: 'Fechar',
    loadingSchema: 'Carregando...',
    privacyNotice: 'Privacidade local.',
    legendTitle: 'Legenda',
    legendCuriousHint: 'Não é um sim',
    legendSimplifiedHint: 'Talvez não é um sim',
    questionSkip: 'Pular',
    quickNavTitle: 'Categorias',
    clearSelection: 'Limpar seleção',
    importJson: 'Importar JSON',
    notificationOkAction: 'OK',
    importSuccess: 'Rascunho JSON importado e restaurado com sucesso.',
    importErrorInvalidJson: 'Arquivo inválido.',
    importErrorIncompatibleVersion: 'Versão do schema incompatível.',
    autosaveOnlineToggleLabel: 'Salvamento automático (on-line)',
    autosaveOnlineSaveNow: 'Salvar agora (on-line)',
    autosaveOnlineActive: 'Salvamento on-line ativo',
    autosaveOnlineSaving: 'Salvando preenchimento on-line...',
    autosaveOnlineSavedAt: 'Salvo on-line às',
    autosaveOnlineSavedNow: 'Preenchimento salvo on-line na sua conta.',
    autosaveOnlineDisabled: 'Salvamento automático (on-line) desativado',
    autosaveOnlineError: 'Não foi possível salvar on-line. Tente novamente.',
    checklistCompletedTitle: 'Checklist concluído!',
    checklistCompletedMessage:
      'Todas as questões visíveis foram respondidas. Você já pode revisar suas escolhas ou exportar seu resultado.',
    checklistCompletedReview: 'Revisar respostas',
    checklistCompletedExport: 'Exportar',
  },
  scales: {
    hard_limit: 'Limite Rígido',
    soft_limit: 'Limite Flexível',
    curious: 'Curiosidade',
    enjoy: 'Gosto',
    favorite: 'Favorito',
    not_applicable: 'Não se aplica',
  },
  roles: {
    general: { primary: 'Geral' },
    giving_receiving: { primary: 'Ativo', secondary: 'Passivo' },
  },
  groups: {
    grp_safety: { title: 'Segurança', description: 'Cuidados prévios.' },
    grp_bondage: { title: 'Bondage', description: 'Cordas e contenção.' },
  },
  items: {
    item_safeword: { label: 'Sistema de Safeword' },
    item_rope: { label: 'Bondage com Cordas' },
  },
  options: {
    opt_traffic: 'Semáforo',
    opt_word: 'Palavra-chave',
  },
};

const EN_US_TRANSLATIONS = {
  ui: {
    title: 'Kink Consent Manager',
    subtitle: 'Limits Checklist',
    languageLabel: 'Language',
    accordionMode: 'Guided (Accordion)',
    fullMode: 'Full View',
    quickFillButton: 'Quick Fill',
    searchPlaceholder: 'Search practice...',
    clearAll: 'Erase responses',
    clearConfirmTitle: 'Clear all responses?',
    clearConfirmMessage: 'All selections will be removed.',
    confirmYes: 'Yes, clear all',
    confirmNo: 'Cancel',
    nextCategory: 'Next Category',
    finishAndExport: 'Finish & Export',
    noResults: 'No items matched.',
    loadingError: 'Unable to load checklist.',
    retry: 'Retry',
    progressLabel: 'Progress',
    otherOptionLabel: 'Other',
    otherOptionPlaceholder: 'Specify...',
    notAnswered: 'Not answered',
    navExport: 'Export',
    quickFillTitle: 'Quick-Fill Wizard',
    quickFillPrev: 'Previous',
    quickFillNext: 'Next',
    quickFillClearKey: 'Clear (0)',
    quickFillShortcutHint: 'Use 1-5.',
    quickFillEmpty: 'No items.',
    quickFillClose: 'Close',
    loadingSchema: 'Loading...',
    privacyNotice: 'Local privacy.',
    legendTitle: 'Legend',
    checklistCompletedTitle: 'Checklist complete!',
    checklistCompletedMessage:
      'All visible questions have been answered. You can review your choices or export your result now.',
    checklistCompletedReview: 'Review responses',
    checklistCompletedExport: 'Export',
    quickNavTitle: 'Categories',
    clearSelection: 'Clear selection',
    importJson: 'Import JSON',
    notificationOkAction: 'OK',
    importSuccess: 'JSON draft imported and restored successfully.',
    importErrorInvalidJson: 'Invalid file.',
    importErrorIncompatibleVersion: 'Schema version incompatible.',
  },
  scales: {
    hard_limit: 'Hard Limit',
    soft_limit: 'Soft Limit',
    curious: 'Curious',
    enjoy: 'Enjoy',
    favorite: 'Favorite',
  },
  roles: {
    general: { primary: 'General' },
    giving_receiving: { primary: 'Giving', secondary: 'Receiving' },
  },
  groups: {
    grp_safety: { title: 'Safety', description: 'Pre-scene agreements.' },
    grp_bondage: { title: 'Bondage', description: 'Ropes and restraints.' },
  },
  items: {
    item_safeword: { label: 'Safeword System' },
    item_rope: { label: 'Rope Restraint' },
  },
  options: {
    opt_traffic: 'Traffic Light',
    opt_word: 'Custom Word',
  },
};

describe('ChecklistPageComponent', () => {
  let fixture: ComponentFixture<ChecklistPageComponent>;
  let checklistState: ChecklistStateService;
  let autosaveService: ChecklistAutosaveService;
  let i18nService: I18nService;
  let feedbackHost: UiFeedbackHostService;
  let router: Router;
  let httpMock: HttpTestingController;
  let getChecklistSchemaMock: jest.Mock<
    Observable<ChecklistSchema>,
    [request?: ChecklistCatalogRequest]
  >;

  /** Espera (sem depender de contagem de ticks) a requisição aparecer; o envio passa por WebCrypto/microtasks. */
  const awaitRequest = async (method: string, url: string): Promise<TestRequest> => {
    for (let attempt = 0; attempt < 50; attempt++) {
      const found = httpMock.match((req) => req.url === url && req.method === method);
      if (found.length > 0) {
        expect(found).toHaveLength(1);
        return found[0];
      }
      await new Promise<void>((resolve) => setTimeout(resolve));
    }
    throw new Error(`Request ${method} ${url} was not issued`);
  };

  const startInMode = async (mode: ChecklistViewMode = 'stepper'): Promise<HTMLElement> => {
    checklistState.setViewMode(mode);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  const createTestModule = async (
    schemaFactory: () => Observable<ChecklistSchema>,
    options?: { authenticated?: boolean; beforeCreate?: () => void },
  ): Promise<void> => {
    getChecklistSchemaMock = jest.fn(schemaFactory);

    await TestBed.configureTestingModule({
      imports: [ChecklistPageComponent],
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
            current: () => MOCK_SCHEMA,
            activate: jest.fn(),
            isEditionReady: jest.fn(() => true),
            ensureEditionActive: jest.fn(() => Promise.resolve()),
          },
        },
      ],
    }).compileComponents();
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', PT_BR_TRANSLATIONS);
    translate.setTranslation('en-US', EN_US_TRANSLATIONS);

    checklistState = TestBed.inject(ChecklistStateService);
    autosaveService = TestBed.inject(ChecklistAutosaveService);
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
          accessToken: 'jwt-page-token',
          expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
        },
      });
    }
    i18nService = TestBed.inject(I18nService);
    feedbackHost = TestBed.inject(UiFeedbackHostService);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    options?.beforeCreate?.();
    fixture = TestBed.createComponent(ChecklistPageComponent);
  };

  beforeEach(() => {
    // jsdom não implementa `window.scrollTo`; evita o `console.error: Not implemented` ruidoso.
    jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => {
    feedbackHost?.dismissAll();
    autosaveService?.stop();
    httpMock?.verify();
    fixture?.destroy();
    clearBrowserStorage();
    TestBed.resetTestingModule();
    jest.restoreAllMocks();
  });

  it('should show skeleton loaders while schema is loading, then render the filling workspace', async () => {
    const schemaSubject = new Subject<ChecklistSchema>();
    await createTestModule(() => schemaSubject.asObservable());

    fixture.detectChanges();
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelectorAll('.kcm-skeleton').length).toBeGreaterThan(0);
    expect(hostEl.querySelector('app-checklist-header')).toBeNull();

    schemaSubject.next(MOCK_SCHEMA);
    schemaSubject.complete();
    await fixture.whenStable();

    expect(getChecklistSchemaMock).toHaveBeenCalledWith(DEFAULT_CHECKLIST_CATALOG_REQUEST);
    expect(hostEl.querySelectorAll('.kcm-skeleton')).toHaveLength(0);
    expect(hostEl.querySelector('app-checklist-header')).not.toBeNull();
    expect(hostEl.querySelector('app-checklist-stepper')).not.toBeNull();
    expect(checklistState.schema()).toEqual(MOCK_SCHEMA);
  });

  it('should render error state when schema loading fails and retry cleanly', async () => {
    let attempt = 0;
    await createTestModule(() => {
      attempt += 1;
      return attempt === 1 ? throwError(() => new Error('Network failure')) : of(MOCK_SCHEMA);
    });

    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const errorEl = hostEl.querySelector('.checklist-page__error');
    expect(errorEl).not.toBeNull();
    expect(errorEl?.textContent).toContain('Erro ao carregar checklist.');

    const retryBtn = hostEl.querySelector<HTMLButtonElement>('.checklist-page__retry-btn');
    expect(retryBtn).not.toBeNull();
    retryBtn!.click();
    await fixture.whenStable();

    expect(getChecklistSchemaMock).toHaveBeenCalledTimes(2);
    expect(hostEl.querySelector('.checklist-page__error')).toBeNull();
    expect(hostEl.querySelector('app-checklist-stepper')).not.toBeNull();
  });

  it('should propagate item answers to ChecklistStateService and switch across stepper, classic, and full views', async () => {
    await createTestModule(() => of(MOCK_SCHEMA));
    const hostEl = await startInMode('stepper');
    const radios = hostEl.querySelectorAll<HTMLInputElement>(
      'mat-radio-button input[type="radio"]',
    );
    radios[0].click();
    await fixture.whenStable();

    expect(checklistState.answers()['item_safeword']).toEqual({ selectedOption: 'opt_traffic' });
    expect(checklistState.answeredItemsCount()).toBe(1);
    expect(checklistState.progressPercentage()).toBe(50);
    expect(hostEl.querySelector('app-checklist-progress-bar')).not.toBeNull();

    // Progress starts collapsed; expand to reveal save/export/rail/legend
    const compactBtn = hostEl.querySelector<HTMLButtonElement>(
      '.checklist-progress-bar__expand-hint',
    )!;
    const detailsSlot = hostEl.querySelector<HTMLElement>('.checklist-progress-bar__details')!;
    expect(compactBtn.querySelector('i.fa-angles-down')).not.toBeNull();
    expect(detailsSlot.hidden).toBe(true);

    compactBtn.click();
    await fixture.whenStable();
    expect(detailsSlot.hidden).toBe(false);
    expect(compactBtn.querySelector('i.fa-angles-up')).not.toBeNull();
    expect(hostEl.querySelector('.checklist-progress-bar__save-btn')).not.toBeNull();
    expect(hostEl.querySelector('.checklist-progress-bar__export-btn')).not.toBeNull();

    const railEl = hostEl.querySelector('.stepper__rail');
    const actionsEl = hostEl.querySelector('.checklist-progress-bar__actions');
    const legendEl = hostEl.querySelector('app-checklist-legend-section');
    expect(railEl).not.toBeNull();
    expect(actionsEl).not.toBeNull();
    expect(legendEl).not.toBeNull();
    expect(legendEl!.closest('app-checklist-progress-bar')).toBeNull();
    expect(
      Boolean(railEl!.compareDocumentPosition(actionsEl!) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
    expect(
      Boolean(actionsEl!.compareDocumentPosition(legendEl!) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    // Collapse again hides details while keeping progress indicator visible
    compactBtn.click();
    await fixture.whenStable();
    expect(detailsSlot.hidden).toBe(true);
    expect(hostEl.querySelector('app-progress-indicator')).not.toBeNull();

    compactBtn.click();
    await fixture.whenStable();
    expect(detailsSlot.hidden).toBe(false);

    // Expand the view section to switch across classic, full, and quick_fill views
    hostEl.querySelector<HTMLButtonElement>('.checklist-view-section__toggle')?.click();
    await fixture.whenStable();
    const modeButtons = hostEl.querySelectorAll<HTMLElement>(
      '.checklist-view-section__mode-select mat-button-toggle button',
    );
    expect(modeButtons).toHaveLength(4);

    modeButtons[2].click();
    await fixture.whenStable();
    expect(checklistState.viewMode()).toBe('classic');
    expect(hostEl.querySelector('app-classic-kink-sheet')).not.toBeNull();
    expect(hostEl.querySelector('app-checklist-stepper')).toBeNull();
    expect(hostEl.querySelector('app-checklist-progress-bar')).not.toBeNull();

    modeButtons[3].click();
    await fixture.whenStable();
    expect(checklistState.viewMode()).toBe('full');
    expect(hostEl.querySelector('app-full-view-container')).not.toBeNull();
    expect(hostEl.querySelector('app-classic-kink-sheet')).toBeNull();
    expect(hostEl.querySelector('app-checklist-progress-bar')).not.toBeNull();

    // Categories quick-nav is hosted in its own section when in full view
    const viewSectionBody = hostEl.querySelector<HTMLElement>('.checklist-view-section__body')!;
    const categoriesSection = hostEl.querySelector('app-checklist-categories-section')!;
    expect(
      Boolean(
        categoriesSection.compareDocumentPosition(
          hostEl.querySelector('app-checklist-legend-section')!,
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    const hostedCategoryNav = categoriesSection.querySelector('app-full-view-category-nav');
    expect(hostedCategoryNav).not.toBeNull();
    expect(hostEl.querySelector('app-full-view-container app-full-view-category-nav')).toBeNull();

    const hostedToggleAllBtn = hostedCategoryNav!.querySelector<HTMLButtonElement>(
      '.full-view__toggle-all-btn',
    )!;
    expect(hostedToggleAllBtn.getAttribute('aria-expanded')).toBe('true');
    hostedToggleAllBtn.click();
    await fixture.whenStable();
    expect(hostedToggleAllBtn.getAttribute('aria-expanded')).toBe('false');
    expect(hostEl.querySelectorAll('app-full-view-container .full-view__items')).toHaveLength(0);
    hostedToggleAllBtn.click();
    await fixture.whenStable();
    expect(hostedToggleAllBtn.getAttribute('aria-expanded')).toBe('true');
    expect(
      hostEl.querySelectorAll('app-full-view-container .full-view__items').length,
    ).toBeGreaterThan(0);

    modeButtons[0].click();
    await fixture.whenStable();
    expect(checklistState.viewMode()).toBe('quick_fill');
    expect(hostEl.querySelector('.quick-fill-inline')).not.toBeNull();
    expect(hostEl.querySelector('app-full-view-container')).toBeNull();
    expect(hostEl.querySelector('app-checklist-categories-section')).toBeNull();
    expect(hostEl.querySelector('app-checklist-progress-bar')).not.toBeNull();

    // Collapse the view section -> header stays; expanded progress details remain available
    hostEl.querySelector<HTMLButtonElement>('.checklist-view-section__toggle')?.click();
    await fixture.whenStable();
    expect(viewSectionBody.hidden).toBe(true);
    expect(hostEl.querySelector('.checklist-header__subtitle')).not.toBeNull();
    expect(hostEl.querySelector('app-checklist-progress-bar')).not.toBeNull();
    expect(hostEl.querySelector('.checklist-progress-bar__save-btn')).not.toBeNull();
    expect(hostEl.querySelector('.checklist-progress-bar__export-btn')).not.toBeNull();
    expect(hostEl.querySelector('.checklist-progress-bar__autosave-toggle')).not.toBeNull();
  });

  it('should switch language without losing answers and update searchable labels via effect', async () => {
    await createTestModule(() => of(MOCK_SCHEMA));
    await fixture.whenStable();

    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    await fixture.whenStable();

    // Initially pt-BR: searching English label "Rope Restraint" yields no match
    checklistState.setSearchQuery('Rope Restraint');
    await fixture.whenStable();
    expect(checklistState.filteredGroups()).toEqual([]);

    // Switch language via I18nService (topbar selector) to en-US without duplicate header toggle
    i18nService.setLanguage('en-US');
    await fixture.whenStable();

    expect(i18nService.currentLang()).toBe('en-US');
    // Answers preserved
    expect(checklistState.answers()['item_rope']).toEqual({
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    // Searchable labels updated via effect -> English search matches item_rope!
    expect(checklistState.filteredGroups()).toHaveLength(1);
    expect(checklistState.filteredGroups()[0].items[0].id).toBe('item_rope');
  });

  it('should open stepper completion screen (review/export) when loading an already completed checklist', async () => {
    await createTestModule(() => of(MOCK_SCHEMA));
    fixture.detectChanges();
    await fixture.whenStable();

    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    checklistState.setItemAnswer('item_rope', {
      primaryScale: ChecklistScaleLevelType.Enjoy,
      secondaryScale: ChecklistScaleLevelType.Favorite,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    const hostEl = await startInMode('stepper');
    expect(hostEl.querySelector('.stepper__panel--completion')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__panel--review')).toBeNull();
    expect(hostEl.querySelector('mat-accordion')).toBeNull();
    expect(hostEl.querySelector('.stepper__completion-title')?.textContent?.trim()).toBe(
      'Guiado (Passos)',
    );
    expect(
      hostEl
        .querySelector('.stepper__completion-counter')
        ?.textContent?.replace(/\s+/g, ' ')
        .trim(),
    ).toBe('2 / 2');
    expect(hostEl.textContent).toContain('Checklist concluído!');
    expect(hostEl.textContent).toContain(
      'Todas as questões visíveis foram respondidas. Você já pode revisar suas escolhas ou exportar seu resultado.',
    );
    expect(
      hostEl.querySelector('app-completion-banner button[data-action="review-checklist"]'),
    ).not.toBeNull();
    expect(
      hostEl.querySelector('app-completion-banner button[data-action="export-checklist"]'),
    ).not.toBeNull();
  });

  it('should advance through stepper steps into completion screen, allow review accordion, and export', async () => {
    await createTestModule(() => of(MOCK_SCHEMA));
    const hostEl = await startInMode('stepper');

    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(checklistState.activeCategoryIndex()).toBe(0);

    // Clicking Next before answering stays on Step 1 and shows validation alert
    hostEl.querySelector<HTMLButtonElement>('.stepper__next-btn')?.click();
    await fixture.whenStable();
    expect(checklistState.activeCategoryIndex()).toBe(0);
    expect(hostEl.querySelector('.stepper__validation-alert')).not.toBeNull();

    // Complete Step 1 -> Step 2 (Bondage)
    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    await fixture.whenStable();
    hostEl.querySelector<HTMLButtonElement>('.stepper__next-btn')?.click();
    await fixture.whenStable();
    expect(checklistState.activeCategoryIndex()).toBe(1);
    expect(navigateSpy).not.toHaveBeenCalled();

    // Complete Step 2 -> completion screen (banner with Revisar / Exportar)
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    await fixture.whenStable();
    hostEl.querySelector<HTMLButtonElement>('.stepper__next-btn')?.click();
    await fixture.whenStable();
    expect(hostEl.querySelector('.stepper__panel--completion')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__panel--review')).toBeNull();

    hostEl
      .querySelector<HTMLButtonElement>(
        'app-completion-banner button[data-action="review-checklist"]',
      )
      ?.click();
    await fixture.whenStable();
    expect(hostEl.querySelector('.stepper__panel--review')).not.toBeNull();
    const expandedPanels = hostEl.querySelectorAll(
      '.stepper__panel--review mat-expansion-panel.mat-expanded',
    );
    expect(expandedPanels).toHaveLength(2);

    // Finish -> /checklist/export
    const finishBtn = hostEl.querySelector<HTMLButtonElement>('.stepper__finish-btn');
    expect(finishBtn).not.toBeNull();
    finishBtn!.click();
    await fixture.whenStable();

    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'export']);
  });

  it('should open confirmation modal via UiFeedbackHostService on clearAll, support interactive saveNow button, and reset answers only when accepted', async () => {
    await createTestModule(() => of(MOCK_SCHEMA));
    const hostEl = await startInMode('stepper');

    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    await fixture.whenStable();

    const confirmSpy = jest
      .spyOn(feedbackHost, 'confirm')
      .mockReturnValueOnce(of(false))
      .mockReturnValueOnce(of(true));
    const saveNowSpy = jest.spyOn(autosaveService, 'saveNow').mockResolvedValue(true);
    const clearAutosaveSpy = jest.spyOn(autosaveService, 'clearAutosave');

    hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__expand-hint')?.click();
    await fixture.whenStable();

    const saveBtn = hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__save-btn');
    expect(saveBtn?.textContent).toContain('Salvar');
    expect(hostEl.querySelector('.checklist-progress-bar__save-meta')?.textContent).toContain(
      'Salvamento automático ativo',
    );
    saveBtn!.click();
    await fixture.whenStable();
    expect(saveNowSpy).toHaveBeenCalledTimes(1);

    const autosaveToggle = hostEl.querySelector<HTMLButtonElement>(
      '.checklist-progress-bar__autosave-toggle button[role="switch"]',
    );
    expect(autosaveToggle).not.toBeNull();
    autosaveToggle!.click();
    await fixture.whenStable();
    expect(autosaveService.isEnabled()).toBe(false);
    expect(hostEl.querySelector('.checklist-progress-bar__save-meta')?.textContent).toContain(
      'Salvamento automático desativado',
    );
    autosaveToggle!.click();
    await fixture.whenStable();
    expect(autosaveService.isEnabled()).toBe(true);

    const clearBtn = hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__clear-btn');
    expect(clearBtn?.disabled).toBe(false);

    const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
    preferences.saveEditionChoice(ChecklistVersionType.Complete);

    // Reject first -> answers remain
    clearBtn!.click();
    await fixture.whenStable();

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(checklistState.answers()['item_safeword']).toEqual({ selectedOption: 'opt_traffic' });
    expect(clearAutosaveSpy).not.toHaveBeenCalled();
    expect(preferences.getEditionChoice()).toBe(ChecklistVersionType.Complete);

    // Trigger again and accept -> answers and encrypted autosave cleared
    clearBtn!.click();
    await fixture.whenStable();

    expect(confirmSpy).toHaveBeenCalledTimes(2);
    expect(checklistState.answers()).toEqual({});
    expect(checklistState.answeredItemsCount()).toBe(0);
    expect(clearAutosaveSpy).toHaveBeenCalledTimes(1);
    expect(preferences.getEditionChoice()).toBeNull();
  });

  // Cenário: a exclusão do registro falha em "Limpar tudo".
  // Objetivo: avisa o erro, mantém as respostas e não anuncia que apagou.
  it('should report the failure and keep the answers when clearing fails', async () => {
    // Arrange
    await createTestModule(() => of(MOCK_SCHEMA));
    const hostEl = await startInMode('stepper');
    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    jest.spyOn(feedbackHost, 'confirm').mockReturnValue(of(true));
    const errorSpy = jest.spyOn(feedbackHost, 'error').mockReturnValue();
    jest.spyOn(autosaveService, 'clearAutosave').mockResolvedValue(false);
    const announceSpy = jest.spyOn(TestBed.inject(AccessibilityService), 'announce');
    hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__expand-hint')?.click();
    await fixture.whenStable();

    // Act
    hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__clear-btn')!.click();
    await fixture.whenStable();

    // Assert
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(announceSpy).not.toHaveBeenCalled();
    expect(Object.keys(checklistState.answers())).toEqual(['item_safeword']);
  });

  it('should render QuickFillWizardModalComponent inline when selected from start screen and propagate keyboard answers', async () => {
    await createTestModule(() => of(MOCK_SCHEMA));
    const hostEl = await startInMode('quick_fill');

    expect(checklistState.viewMode()).toBe('quick_fill');
    expect(hostEl.querySelector('.quick-fill-inline')).not.toBeNull();
    expect(hostEl.querySelector('.quick-fill-backdrop')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__context--prev')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__context--next')).toBeNull();

    // Step 1 is single_choice (item_safeword) -> key '1' selects opt_traffic and advances to Step 2 (item_rope)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    await fixture.whenStable();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '5' }));
    await fixture.whenStable();

    expect(checklistState.answers()['item_safeword']).toEqual({ selectedOption: 'opt_traffic' });
    expect(checklistState.answers()['item_rope']).toEqual({
      primaryScale: ChecklistScaleLevelType.Favorite,
    });
  });

  it('should navigate back to /checklist (mode selector) without a dashboard button in top route nav', async () => {
    await createTestModule(() => of(MOCK_SCHEMA));
    const hostEl = await startInMode('stepper');
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(hostEl.querySelector('button[data-action="go-to-dashboard"]')).toBeNull();

    hostEl
      .querySelector<HTMLButtonElement>('button[data-action="back-to-checklist-start"]')
      ?.click();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);
  });

  it('should display completion banner inside question view bodies when completed and support review, back, and export actions', async () => {
    await createTestModule(() => of(MOCK_SCHEMA));
    const hostEl = await startInMode('quick_fill');
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(hostEl.querySelector('app-completion-banner')).toBeNull();

    // Com uma pergunta ainda sem resposta, o Preenchimento Rápido segue nos passos, sem banner externo
    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('app-completion-banner')).toBeNull();

    // Um papel marcado na escala de papel duplo já conclui o checklist (mesma regra do progresso e do Guiado)
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    await fixture.whenStable();

    const banner = hostEl.querySelector(
      '.checklist-page__content app-completion-banner .completion-banner',
    );
    expect(banner).not.toBeNull();
    expect(hostEl.querySelector('.quick-fill--completed app-completion-banner')).not.toBeNull();
    expect(hostEl.querySelectorAll('app-completion-banner')).toHaveLength(1);
    expect(banner?.textContent).toContain('Checklist concluído!');

    // Clicking Anterior inside QuickFill completion screen steps back to the last question
    const quickFillPrevBtn = hostEl.querySelector<HTMLButtonElement>('.quick-fill__prev-btn');
    expect(quickFillPrevBtn).not.toBeNull();
    quickFillPrevBtn!.click();
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('app-completion-banner')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent).toContain(
      'Bondage com Cordas',
    );

    // Answering the missing side of the last step re-enters the QuickFill completion screen
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed app-completion-banner')).not.toBeNull();

    const reviewBtn = hostEl.querySelector<HTMLButtonElement>(
      '.quick-fill--completed app-completion-banner button[data-action="review-checklist"]',
    );
    expect(reviewBtn).not.toBeNull();

    // Clicking review keeps the current mode and only opens the review panel
    reviewBtn!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(checklistState.viewMode()).toBe('quick_fill');
    expect(hostEl.querySelector('.stepper__panel--review')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__panel--review app-completion-banner')).not.toBeNull();
    expect(
      hostEl.querySelector('app-completion-banner button[data-action="review-checklist"]'),
    ).toBeNull();

    // Clicking export from banner navigates to /checklist/export
    hostEl
      .querySelector<HTMLButtonElement>(
        '.stepper__panel--review app-completion-banner button[data-action="export-checklist"]',
      )!
      .click();
    await fixture.whenStable();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'export']);
  });

  // Cenário: Sessão autenticada em /checklist/fill exibindo switch único on-line, botão Salvar e exclusão remota.
  // Objetivo: Garantir que apenas 1 switch ("Salvamento automático (on-line)") exista, que Salvar envie PUT e Limpar tudo envie DELETE.
  it('should show single online autosave switch, save via PUT on Salvar click, and delete remotely on clearAll when authenticated', async () => {
    await createTestModule(() => of(MOCK_SCHEMA), { authenticated: true });
    const hostEl = await startInMode('stepper');

    const getReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(getReq.request.method).toBe('GET');
    getReq.flush({ isSuccess: false, statusCode: 404 }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    // Primeiro checklist logado: o POST de pré-preenchimento falha e o fluxo segue vazio.
    // A leitura do rascunho local usa WebCrypto (assíncrono real): espera a requisição aparecer.
    const prefillReq = await awaitRequest('POST', 'https://api.example.test/api/v1/checklists');
    prefillReq.flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    // A tela só libera o preenchimento quando a restauração da conta termina.
    await new Promise<void>((resolve) => setTimeout(resolve));
    await fixture.whenStable();

    hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__expand-hint')?.click();
    await fixture.whenStable();

    expect(hostEl.querySelectorAll('app-checklist-progress-bar mat-slide-toggle')).toHaveLength(1);
    expect(hostEl.querySelector('.checklist-progress-bar__autosave-toggle')?.textContent).toContain(
      'Salvamento automático (on-line)',
    );
    expect(hostEl.querySelector('.checklist-progress-bar__save-meta i.fa-cloud')).not.toBeNull();

    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    await fixture.whenStable();

    const saveBtn = hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__save-btn')!;
    expect(saveBtn.textContent).toContain('Salvar');
    saveBtn.click();

    const putReq = await awaitRequest('PUT', 'https://api.example.test/api/v1/checklists/current');
    putReq.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 1,
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: putReq.request.body.answersJson,
        clientUpdatedAtUtc: '2026-11-27T14:00:00.000Z',
        version: 1,
        createdAt: '2026-11-27T14:00:00.000Z',
        updatedAt: '2026-11-27T14:00:00.000Z',
      },
    });
    await new Promise<void>((resolve) => setTimeout(resolve));
    await fixture.whenStable();

    expect(hostEl.querySelector('.checklist-progress-bar__save-meta')?.textContent).toContain(
      'Salvo on-line às',
    );

    jest.spyOn(feedbackHost, 'confirm').mockReturnValueOnce(of(true));
    hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__clear-btn')!.click();

    const deleteReq = httpMock.expectOne('https://api.example.test/api/v1/checklists/current');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush({ isSuccess: true, statusCode: 200, data: true });
    await fixture.whenStable();

    expect(checklistState.answers()).toEqual({});
  });

  // Cenário: a explicação do nível "Interesse / Curiosidade" sai do i18n e chega à legenda.
  it('should pass the translated curious level hint to the legend section', async () => {
    // Arrange
    await createTestModule(() => of(MOCK_SCHEMA));

    // Act
    const hostEl = await startInMode('classic');

    // Assert
    const hint = hostEl.querySelector('.checklist-legend-section__hint');
    expect(hint?.textContent).toBe('Não é um sim');
  });

  describe('account restore', () => {
    const CURRENT_URL = 'https://api.example.test/api/v1/checklists/current';
    const ACCOUNT = {
      isSuccess: true,
      statusCode: 200,
      data: {
        id: 1,
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_safeword":{"selectedOption":"opt_traffic"}}',
        clientUpdatedAtUtc: '2026-11-27T14:00:00.000Z',
        version: 2,
        createdAt: '2026-11-27T14:00:00.000Z',
        updatedAt: '2026-11-27T14:00:00.000Z',
      },
    };

    const openSignedIn = async (): Promise<HTMLElement> => {
      await createTestModule(() => of(MOCK_SCHEMA), { authenticated: true });
      return startInMode('stepper');
    };
    const settleView = async (): Promise<void> => {
      await new Promise<void>((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };

    // Cenário: a consulta à conta está em curso.
    // Objetivo: não há como responder, o carregamento é anunciado e a resposta da conta aparece ao terminar.
    it('should not accept answers while the account is being restored', async () => {
      // Arrange
      const hostEl = await openSignedIn();
      const request = httpMock.expectOne(CURRENT_URL);

      // Act
      const inputsDuringRestore = hostEl.querySelectorAll('app-checklist-stepper').length;
      const loading = hostEl.querySelector('.checklist-page__loading[role="status"]');
      const announced = loading?.querySelector('.sr-only')?.textContent?.trim();
      request.flush(ACCOUNT);
      await settleView();

      // Assert
      expect(inputsDuringRestore).toBe(0);
      expect(announced).toBeTruthy();
      expect(hostEl.querySelector('app-checklist-stepper')).not.toBeNull();
      expect(Object.keys(checklistState.answers())).toEqual(['item_safeword']);
    });

    // Cenário: a consulta à conta falha e a pessoa tenta de novo.
    // Objetivo: o preenchimento fica pausado com aviso, sem prender a tela, e volta quando a conta responde.
    it('should pause filling when the account cannot be loaded and allow a retry', async () => {
      // Arrange
      const hostEl = await openSignedIn();
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
      await settleView();
      const inputsAfterFailure = hostEl.querySelectorAll('app-checklist-stepper').length;
      const alert = hostEl.querySelector('[data-state="account-load-failed"][role="alert"]');

      // Act
      hostEl.querySelector<HTMLButtonElement>('[data-action="retry-account-load"]')?.click();
      await fixture.whenStable();
      httpMock.expectOne(CURRENT_URL).flush(ACCOUNT);
      await settleView();

      // Assert
      expect(inputsAfterFailure).toBe(0);
      expect(alert).not.toBeNull();
      expect(hostEl.querySelector('[data-state="account-load-failed"]')).toBeNull();
      expect(hostEl.querySelector('app-checklist-stepper')).not.toBeNull();
    });

    // Cenário: a pessoa aciona "Tentar novamente" e o botão sai da tela.
    // Objetivo: o foco vai para o contêiner da página, que permanece; sem clique, o foco não se move.
    it('should keep the focus on a stable element after the retry', async () => {
      // Arrange
      const hostEl = await openSignedIn();
      document.body.appendChild(hostEl);
      httpMock.expectOne(CURRENT_URL).flush({}, { status: 500, statusText: 'Server Error' });
      await settleView();
      const focusBeforeClick = document.activeElement;
      const button = hostEl.querySelector<HTMLButtonElement>('[data-action="retry-account-load"]')!;
      button.focus();

      // Act
      button.click();
      await fixture.whenStable();
      httpMock.expectOne(CURRENT_URL).flush(ACCOUNT);
      await settleView();

      // Assert
      expect(focusBeforeClick).toBe(document.body);
      expect(document.activeElement).toBe(hostEl.querySelector('.checklist-page'));
      hostEl.remove();
    });
  });

  describe('answer announcements', () => {
    const { HardLimit, Favorite, NotApplicable } = ChecklistScaleLevelType;

    const openWithCaptions = async (mode: ChecklistViewMode): Promise<jest.SpyInstance> => {
      await createTestModule(() => of(MOCK_SCHEMA));
      await startInMode(mode);
      const accessibility = TestBed.inject(AccessibilityService);
      jest.spyOn(accessibility, 'visualCaptionsEnabled').mockReturnValue(true);
      return jest.spyOn(accessibility, 'announce').mockImplementation(() => undefined);
    };
    const answerRope = (patch: Partial<ItemResponseValue>, fromQuickFill: boolean): void =>
      fixture.componentInstance['onAnswerChange']({ itemId: 'item_rope', patch }, fromQuickFill);

    // Cenário: respostas de uma pergunta de dois papéis no Preenchimento Rápido, inclusive o 0 e desmarcar.
    // Objetivo: anunciar papel e resposta, sem repetir a pergunta.
    it.each([
      [{ primaryScale: Favorite }, 'Ativo: Favorito'],
      [{ secondaryScale: NotApplicable }, 'Passivo: Não se aplica'],
      [
        { primaryScale: HardLimit, secondaryScale: HardLimit },
        'Ativo: Limite Rígido. Passivo: Limite Rígido',
      ],
      [{ secondaryScale: undefined }, 'Passivo: Falta responder'],
    ])('should announce the role in quick fill for %j', async (patch, expected) => {
      // Arrange
      const announce = await openWithCaptions('quick_fill');

      // Act
      answerRope(patch, true);

      // Assert
      expect(announce).toHaveBeenCalledWith(expected);
    });

    // Cenário: a mesma pergunta respondida em outro modo.
    // Objetivo: a pergunta vem antes do papel.
    it('should announce the question and the role in the other modes', async () => {
      // Arrange
      const announce = await openWithCaptions('stepper');

      // Act
      answerRope({ secondaryScale: Favorite }, false);

      // Assert
      expect(announce).toHaveBeenCalledWith('Bondage com Cordas, Passivo: Favorito');
    });

    // Cenário: atalho no assistente embutido na página.
    // Objetivo: o assistente é identificado como origem da resposta.
    it('should announce only the role when the answer comes from the wizard', async () => {
      // Arrange
      const announce = await openWithCaptions('quick_fill');
      checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      await fixture.whenStable();

      // Act
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q' }));
      await fixture.whenStable();

      // Assert
      expect(announce).toHaveBeenCalledWith('Passivo: Limite Rígido');
    });
  });

  // Cenário: Pular em grupo com legendas ativas.
  // Objetivo: o lote grava todas as respostas e faz um único anúncio.
  it('should announce a group skip only once', async () => {
    // Arrange
    await createTestModule(() => of(MOCK_SCHEMA));
    await startInMode('stepper');
    const accessibility = TestBed.inject(AccessibilityService);
    jest.spyOn(accessibility, 'visualCaptionsEnabled').mockReturnValue(true);
    const announce = jest.spyOn(accessibility, 'announce').mockImplementation(() => undefined);
    const level = ChecklistScaleLevelType.Enjoy;

    // Act
    fixture.componentInstance['onAnswersChange']([
      { itemId: 'item_rope', patch: { primaryScale: level, secondaryScale: level } },
    ]);

    // Assert
    expect(announce).toHaveBeenCalledTimes(1);
    expect(checklistState.answers()['item_rope']).toEqual({
      primaryScale: level,
      secondaryScale: level,
    });
  });

  // Cenário: limpar o grupo com legendas ativas.
  // Objetivo: um único anúncio, o de limpeza, com a quantidade.
  it('should announce a group clear once with its own message', async () => {
    // Arrange
    await createTestModule(() => of(MOCK_SCHEMA));
    await startInMode('stepper');
    const accessibility = TestBed.inject(AccessibilityService);
    jest.spyOn(accessibility, 'visualCaptionsEnabled').mockReturnValue(true);
    const announce = jest.spyOn(accessibility, 'announce').mockImplementation(() => undefined);
    const translateUi = jest.spyOn(TestBed.inject(I18nService), 'translateUi');

    // Act
    fixture.componentInstance['onAnswersChange']([
      { itemId: 'item_rope', patch: { primaryScale: undefined, secondaryScale: undefined } },
    ]);

    // Assert
    expect(announce).toHaveBeenCalledTimes(1);
    expect(translateUi).toHaveBeenCalledWith('groupSkipCleared', { count: 1 });
  });

  // Cenário: legenda na Simplificada.
  // Objetivo: a frase cita "Talvez"; as outras edições mantêm a frase de curiosidade.
  it('should use the Simplified legend hint only in the Simplified edition', async () => {
    // Arrange
    await createTestModule(() => of(MOCK_SCHEMA));
    await startInMode('stepper');
    const hint = (): string | undefined =>
      fixture.componentInstance['legendSectionLabels']().curiousHint;
    const minimalHint = hint();

    // Act
    checklistState.setVersionType(ChecklistVersionType.Simplified);

    // Assert
    expect(minimalHint).toBe('Não é um sim');
    expect(hint()).toBe('Talvez não é um sim');
  });

  // Cenário: nível 0 na legenda.
  // Objetivo: só a Simplificada mostra "Pular"; as outras edições mantêm "Não se aplica".
  it('should label the skip level as "Pular" in the legend only in the Simplified edition', async () => {
    // Arrange
    const skipScale = {
      ...MOCK_SCHEMA.scales[0],
      id: ChecklistScaleLevelType.NotApplicable,
      order: 0,
    };
    await createTestModule(() =>
      of({ ...MOCK_SCHEMA, scales: [skipScale, ...MOCK_SCHEMA.scales] }),
    );
    await startInMode('stepper');
    const legendTexts = (): string[] =>
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll(
          'app-checklist-legend-section .legend-bar__label',
        ),
        (label) => label.textContent?.trim() ?? '',
      );
    const minimalTexts = legendTexts();

    // Act
    checklistState.setVersionType(ChecklistVersionType.Simplified);
    await fixture.whenStable();

    // Assert
    expect(minimalTexts).toContain('Não se aplica');
    expect(minimalTexts).not.toContain('Pular');
    expect(legendTexts()).toContain('Pular');
    expect(legendTexts()).not.toContain('Não se aplica');
  });

  describe('position on the progress bar', () => {
    const fill = (host: HTMLElement): string | undefined =>
      host.querySelector<HTMLElement>('.progress-indicator__position')?.style.width;
    const stats = (host: HTMLElement): string | undefined =>
      host.querySelector('.progress-indicator__stats')?.textContent?.trim();
    const answerAll = async (): Promise<void> => {
      checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
      checklistState.setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Enjoy,
      });
      await fixture.whenStable();
    };

    // Cenário: checklist completo no Preenchimento Rápido e volta até a primeira pergunta.
    // Objetivo: a barra recua para metade (1 de 2) e o número continua 2 / 2 (100%).
    it('should move back only the bar in quick fill', async () => {
      await createTestModule(() => of(MOCK_SCHEMA));
      const host = await startInMode('quick_fill');
      await answerAll();
      const goBack = async (): Promise<void> => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
        await fixture.whenStable();
      };

      while (fill(host) !== '50%' && host.querySelector('.quick-fill__prev-btn:not(:disabled)')) {
        await goBack();
      }

      expect(fill(host)).toBe('50%');
      expect(stats(host)).toBe('2 / 2 (100%)');
    });

    // Cenário: checklist completo no Guiado, com a primeira categoria aberta.
    // Objetivo: a barra fica na primeira categoria e o número não muda.
    it('should follow the open category in the guided mode', async () => {
      await createTestModule(() => of(MOCK_SCHEMA));
      const host = await startInMode('stepper');
      await answerAll();
      fixture.componentInstance['onActiveStepChange'](0);
      await fixture.whenStable();

      expect(fill(host)).toBe('50%');
      expect(stats(host)).toBe('2 / 2 (100%)');
    });

    // Cenário: checklist completo no Clássico e na Página Única, com a página rolada a 25%.
    // Objetivo: a barra segue a rolagem e o número não muda.
    it.each<ChecklistViewMode>(['classic', 'full'])(
      'should follow the scroll in %s',
      async (mode) => {
        // Sem layout no jsdom: a medição real fica parada para o valor do teste valer.
        jest.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
        await createTestModule(() => of(MOCK_SCHEMA));
        const host = await startInMode(mode);
        await answerAll();
        fixture.componentInstance['scrollPosition'].set(25);
        await fixture.whenStable();

        expect(fill(host)).toBe('25%');
        expect(stats(host)).toBe('2 / 2 (100%)');
      },
    );
  });

  describe('quick fill layout and focus', () => {
    const pageClass = (): boolean =>
      (fixture.nativeElement as HTMLElement)
        .querySelector('.checklist-page')!
        .classList.contains('checklist-page--quick-fill');

    // Cenário: cada modo de preenchimento e o painel de revisão sobre o Preenchimento Rápido.
    // Objetivo: só o Preenchimento Rápido solta o bloco fixo do topo.
    it.each([
      ['quick_fill', true],
      ['stepper', false],
      ['classic', false],
      ['full', false],
    ] as const)('should release the sticky block in %s: %s', async (mode, released) => {
      // Arrange
      await createTestModule(() => of(MOCK_SCHEMA));

      // Act
      await startInMode(mode);

      // Assert
      expect(pageClass()).toBe(released);
    });

    // Cenário: revisão aberta a partir do Preenchimento Rápido.
    // Objetivo: o bloco do topo volta a ser fixo.
    it('should keep the sticky block on the review panel', async () => {
      // Arrange
      await createTestModule(() => of(MOCK_SCHEMA));
      await startInMode('quick_fill');

      // Act
      fixture.componentInstance['onReviewChecklist']();
      await fixture.whenStable();

      // Assert
      expect(pageClass()).toBe(false);
    });

    // Cenário: modo escolhido no seletor com ponteiro e com teclado.
    // Objetivo: só o ponteiro leva o foco ao cartão da pergunta.
    it.each([
      [1, true],
      [0, false],
    ])('should move the focus after a selection with detail %i: %s', async (detail, moved) => {
      // Arrange
      await createTestModule(() => of(MOCK_SCHEMA));
      await startInMode('stepper');
      const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        'app-checklist-view-section mat-button-toggle button',
      )!;
      button.focus();

      // Act
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
      await fixture.whenStable();

      // Assert
      const card = (fixture.nativeElement as HTMLElement).querySelector('.quick-fill__current');
      expect(card).not.toBeNull();
      expect(document.activeElement === card).toBe(moved);
    });
  });

  describe('answer announcements without two roles', () => {
    const singleRoleSchema: ChecklistSchema = {
      ...MOCK_SCHEMA,
      groups: [
        ...MOCK_SCHEMA.groups,
        buildGroup({
          id: 'grp_care',
          order: 3,
          defaultDualRole: false,
          rolePairId: ChecklistRolePairType.General,
          items: [{ id: 'item_checkin', type: ChecklistQuestionType.ScaleMatrix, dualRole: false }],
        }),
      ],
    };

    // Cenário: resposta de escala de papel único e de pergunta sem escala, com legendas ligadas.
    // Objetivo: anunciar a pergunta, com o valor quando há escala, sem nome de papel.
    it.each([
      ['item_checkin', { primaryScale: ChecklistScaleLevelType.Favorite }, /^[^:,]+: Favorito$/],
      ['item_safeword', { selectedOption: 'opt_traffic' }, /^[^:,]+$/],
    ])('should announce %s without a role', async (itemId, patch, expected) => {
      // Arrange
      await createTestModule(() => of(singleRoleSchema));
      await startInMode('quick_fill');
      const accessibility = TestBed.inject(AccessibilityService);
      jest.spyOn(accessibility, 'visualCaptionsEnabled').mockReturnValue(true);
      const announce = jest.spyOn(accessibility, 'announce').mockImplementation(() => undefined);

      // Act
      fixture.componentInstance['onAnswerChange']({ itemId, patch }, true);

      // Assert
      expect(announce).toHaveBeenCalledWith(expect.stringMatching(expected));
    });
  });

  describe('checklist chrome preferences persistence', () => {
    // Cenário: Usuário abre o checklist com preferências previamente salvas e alterna as 3 seções recolhíveis.
    // Objetivo: Restaurar os estados salvos do navegador e persistir cada alteração em kcm_checklist_chrome_v1.
    it('should restore and persist view, progress, and legend expand/collapse states', async () => {
      // Arrange
      await createTestModule(() => of(MOCK_SCHEMA), {
        beforeCreate: () => {
          TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).saveChecklistChrome({
            viewSectionExpanded: true,
            progressExpanded: true,
            legendExpanded: false,
          });
        },
      });
      const hostEl = await startInMode('stepper');

      const viewBody = hostEl.querySelector<HTMLElement>('.checklist-view-section__body')!;
      const progressDetails = hostEl.querySelector<HTMLElement>(
        '.checklist-progress-bar__details',
      )!;
      const legendBody = hostEl.querySelector<HTMLElement>('.checklist-legend-section__body')!;

      // Assert — restaurado das preferências salvas
      expect(viewBody.hidden).toBe(false);
      expect(progressDetails.hidden).toBe(false);
      expect(legendBody.hidden).toBe(true);

      // Act — alternar as três seções
      hostEl.querySelector<HTMLButtonElement>('.checklist-view-section__toggle')!.click();
      hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__expand-hint')!.click();
      hostEl.querySelector<HTMLButtonElement>('.checklist-legend-section__toggle')!.click();
      await fixture.whenStable();

      // Assert — invertido no DOM e persistido
      expect(viewBody.hidden).toBe(true);
      expect(progressDetails.hidden).toBe(true);
      expect(legendBody.hidden).toBe(false);
      expect(TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).getChecklistChrome()).toEqual({
        viewSectionExpanded: false,
        progressExpanded: false,
        legendExpanded: true,
      });
    });

    // Cenário: preenchimento aberto como visitante; a conta 19, com outros painéis salvos, entra.
    // Objetivo: reler os três estados sem gravar; o primeiro clique grava só na conta.
    it('should reread the panel states when the account changes', async () => {
      // Arrange
      await createTestModule(() => of(MOCK_SCHEMA), {
        beforeCreate: () => {
          const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
          const scope = TestBed.inject(StorageScopeService);
          scope.activate(19);
          preferences.saveChecklistChrome({
            viewSectionExpanded: true,
            progressExpanded: true,
            legendExpanded: false,
          });
          scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
        },
      });
      const hostEl = await startInMode('stepper');
      const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
      const scope = TestBed.inject(StorageScopeService);
      const save = jest.spyOn(preferences, 'saveChecklistChrome');
      const hidden = (selector: string): boolean =>
        hostEl.querySelector<HTMLElement>(selector)!.hidden === true;
      const states = (): boolean[] => [
        hidden('.checklist-view-section__body'),
        hidden('.checklist-progress-bar__details'),
        hidden('.checklist-legend-section__body'),
      ];
      const asGuest = states();

      // Act
      scope.activate(19);
      fixture.detectChanges();
      await fixture.whenStable();
      const asAccount = states();
      const savesOnSwitch = save.mock.calls.length;
      hostEl.querySelector<HTMLButtonElement>('.checklist-legend-section__toggle')!.click();
      await fixture.whenStable();
      const saved = preferences.getChecklistChrome();
      scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
      fixture.detectChanges();
      await fixture.whenStable();

      // Assert
      expect(asGuest).toEqual([true, true, false]);
      expect(asAccount).toEqual([false, false, true]);
      expect(savesOnSwitch).toBe(0);
      expect(saved).toEqual({
        viewSectionExpanded: true,
        progressExpanded: true,
        legendExpanded: true,
      });
      expect(states()).toEqual(asGuest);
      expect(preferences.getChecklistChrome()).toBeNull();
    });
  });
});
