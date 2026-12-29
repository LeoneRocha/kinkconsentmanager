import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, type WritableSignal } from '@angular/core';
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
  AccessibilityService,
  AuthService,
  ChecklistAutosaveService,
  ChecklistStateService,
  ProfileApiService,
  UiFeedbackHostService,
  ChecklistCatalogService,
  TelemetryService,
} from '../../../../core/services';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../../../../core/repositories/user-preferences.repository';
import { StorageScopeService } from '../../../../core/storage/storage-scope.service';
import {
  CsvExportService,
  FileDownloadService,
  IMAGE_CANVAS_RENDERER,
  PDF_MAKER_LOADER,
  PdfExportService,
  PdfMakerInstance,
  PNG_RENDERER,
  XlsxExportService,
} from '../../services';
import { ExportPageComponent } from './export-page.component';
import {
  buildCompleteEditionSchema,
  buildGroup,
  EDITION_COMPLETE_ONLY_ITEM_ID,
} from '../../../../core/testing/checklist-schema.fixtures';
import {
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../../core/models/enums';
import { loadLocaleBundle } from '../../../../core/testing/i18n-bundles.fixtures';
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
      id: ChecklistScaleLevelType.Enjoy,
      order: 2,
      color: '#388E3C',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-check-circle',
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
    buildGroup({
      id: 'grp_bondage',
      order: 2,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [{ id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix }],
    }),
  ],
};

const PT_BR_TRANSLATIONS = {
  ui: {
    title: 'Kink Consent Manager',
    exportTitle: 'Prévia e Exportação do Checklist',
    exportSubtitle: 'Revise suas respostas',
    privacyNotice: 'Privacidade local',
    backToChecklist: 'Voltar ao Checklist',
    downloadPng: 'Baixar em imagem',
    downloadPdf: 'Baixar PDF',
    printSummary: 'Imprimir',
    exportJson: 'Exportar JSON',
    exportCsv: 'Baixar CSV',
    exportXlsx: 'Baixar Excel',
    itemHeader: 'Prática / Item',
    valueHeader: 'Resposta',
    legendTitle: 'Legenda da Escala',
    schemaVersionLabel: 'Versão do Schema',
    generatedAtLabel: 'Gerado em',
    notAnswered: 'Não respondido',
    otherOptionLabel: 'Outro',
    previewHeading: 'Resumo Completo das Respostas',
    exportLayoutLabel: 'Estilo da prévia',
    exportLayoutModern: 'Visualização Moderna',
    exportLayoutClassic: 'Visualização Clássica',
    exportStep1Title: '1. Escolha o estilo do resumo',
    exportStep1Hint:
      'Selecione Visualização Moderna ou Visualização Clássica para ver o resumo e liberar os botões de exportação.',
    exportStep2Title: '2. Exporte seu checklist',
    exportStep3Title: '3. Backup',
    exportStep3Hint:
      'Salve suas respostas em JSON para backup local ou importe um arquivo salvo anteriormente para restaurar e continuar editando.',
    exportStep4Title: '4. Compartilhar link somente leitura',
    exportStep4Hint: 'Disponível após preencher e salvar todas as questões na sua conta on-line.',
    shareRequiresAuthHint:
      'Entre na sua conta para salvar on-line e gerar um link de compartilhamento.',
    exportLayoutModernDesc:
      'Tabelas detalhadas por categoria com pílulas coloridas e leitura facilitada.',
    exportLayoutClassicDesc:
      'Folha compacta em múltiplas colunas com círculos coloridos no estilo tradicional.',
    exportSelectLayoutPrompt:
      'Escolha acima entre Visualização Moderna ou Visualização Clássica para visualizar o resumo completo e habilitar os botões de exportação.',
    loadingSchema: 'Carregando checklist...',
    loadingError: 'Erro ao carregar.',
    retry: 'Tentar novamente',
    exportSuccess: 'Arquivo exportado com sucesso.',
    exportError: 'Erro na exportação.',
    notificationOkAction: 'OK',
    exportIncludeProfileLabel: 'Incluir interesses do perfil',
    exportIncludeProfileHint: 'Adiciona interesses após o checklist.',
    exportIncludeProfileNoProfileHint: 'Complete seu perfil.',
    exportIncludeProfileAbortNoProfile: 'Complete seu perfil antes de exportar.',
    exportIncludeProfileGoToProfile: 'Ir para Meu Perfil',
    exportSharePendingProfileNotice:
      'O link de compartilhamento ativo ainda não inclui as informações do seu perfil.',
    exportShareSyncProfileButton: 'Atualizar link com perfil',
    shareIncludeProfileLabel: 'Incluir interesses do perfil no link',
    shareAllowPartnerExportLabel: 'Permitir exportar ou imprimir',
    shareAllowPartnerExportHint: 'Desmarque para dificultar cópia.',
    sharePartnerExportAllowedBadge: 'Exportação permitida',
    sharePartnerExportBlockedBadge: 'Só leitura',
    sharePartnerExportUpdateError: 'Erro ao atualizar permissão.',
    exportProfileSectionTitle: 'Interesses',
    exportProfileSheetName: 'Perfil',
    exportProfileFieldHeader: 'Campo',
    exportProfileValueHeader: 'Preferência',
    exportProfileNotInformed: 'Não informado',
  },
  participantRoles: { top: 'Top' },
  profile: {
    displayNameLabel: 'Nome',
    rolesLabel: 'Papéis',
    painToleranceLabel: 'Dor',
    theoreticalExperienceLabel: 'Teórica',
    practicalExperienceLabel: 'Prática',
    relationshipTypesLabel: 'Relacionamento',
    locationsLabel: 'Locais',
    interestCategoriesLabel: 'Interesses',
    painTolerance: { medium: 'Média' },
    experienceLevels: { none: 'Nenhuma', '0_3': '0-3 anos' },
    relationshipTypes: { monogamy: 'Monogamia' },
    locations: { private: 'Privado' },
    interestCategories: { bondage: 'Bondage' },
  },
  scales: {
    hard_limit: 'Limite Rígido',
    enjoy: 'Gosto',
  },
  roles: {
    giving_receiving: { primary: 'Ativo', secondary: 'Passivo' },
    general: { primary: 'Geral' },
  },
  groups: {
    grp_safety: { title: 'Segurança' },
    grp_bondage: { title: 'Bondage' },
  },
  items: {
    item_safeword: { label: 'Safeword' },
    item_rope: { label: 'Cordas' },
  },
  options: {
    opt_traffic: 'Semáforo',
  },
};

describe('ExportPageComponent', () => {
  let fixture: ComponentFixture<ExportPageComponent>;
  let checklistState: ChecklistStateService;
  let feedbackHost: UiFeedbackHostService;
  let router: Router;

  let schemaRepoMock: {
    load: jest.Mock<Observable<ChecklistSchema>, [request?: ChecklistCatalogRequest]>;
    current: WritableSignal<ChecklistSchema | null>;
    activate: jest.Mock;
    isEditionReady: jest.Mock;
    ensureEditionActive: jest.Mock;
  };
  let fileDownloadMock: { downloadBlob: jest.Mock; downloadDataUrl: jest.Mock };
  let pngRendererMock: jest.Mock<Promise<string>, [HTMLElement]>;
  let canvasRendererMock: jest.Mock<Promise<HTMLCanvasElement>, [HTMLElement]>;
  let pdfDownloadMock: jest.Mock<Promise<void>, [string?]>;
  let pdfLoaderMock: jest.Mock<Promise<PdfMakerInstance>, []>;

  beforeEach(async () => {
    document.documentElement.classList.remove('app-read-aloud-icons');

    schemaRepoMock = {
      load: jest
        .fn<Observable<ChecklistSchema>, [ChecklistCatalogRequest?]>()
        .mockReturnValue(of(MOCK_SCHEMA)),
      current: signal<ChecklistSchema | null>(null),
      activate: jest.fn(),
      isEditionReady: jest.fn(() => true),
      ensureEditionActive: jest.fn(() => Promise.resolve()),
    };
    fileDownloadMock = {
      downloadBlob: jest.fn(),
      downloadDataUrl: jest.fn(),
    };
    pngRendererMock = jest
      .fn<Promise<string>, [HTMLElement]>()
      .mockResolvedValue('data:image/png;base64,EXPORTED');
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 900;
    canvas.toBlob = jest.fn((callback: BlobCallback) =>
      callback(new Blob(['jpeg'], { type: 'image/jpeg' })),
    );
    canvasRendererMock = jest
      .fn<Promise<HTMLCanvasElement>, [HTMLElement]>()
      .mockResolvedValue(canvas);
    pdfDownloadMock = jest.fn<Promise<void>, [string?]>().mockResolvedValue(undefined);
    pdfLoaderMock = jest.fn<Promise<PdfMakerInstance>, []>().mockResolvedValue({
      createPdf: () => ({ download: pdfDownloadMock }),
    });

    await TestBed.configureTestingModule({
      imports: [ExportPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'pt-BR' }),
        { provide: ChecklistCatalogService, useValue: schemaRepoMock },
        { provide: FileDownloadService, useValue: fileDownloadMock },
        { provide: PNG_RENDERER, useValue: pngRendererMock },
        { provide: IMAGE_CANVAS_RENDERER, useValue: canvasRendererMock },
        { provide: PDF_MAKER_LOADER, useValue: pdfLoaderMock },
      ],
    }).compileComponents();
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', PT_BR_TRANSLATIONS);
    translate.use('pt-BR');

    checklistState = TestBed.inject(ChecklistStateService);
    feedbackHost = TestBed.inject(UiFeedbackHostService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    feedbackHost?.dismissAll();
    jest.restoreAllMocks();
    clearBrowserStorage();
  });

  const createPage = async (): Promise<void> => {
    fixture = TestBed.createComponent(ExportPageComponent);
    await fixture.whenStable();
  };

  it('should require choosing a layout first, keep export buttons disabled until chosen, then render visible + offscreen previews and unlock green buttons', async () => {
    expect(checklistState.schema()).toBeNull();
    await createPage();

    expect(schemaRepoMock.load).toHaveBeenCalledTimes(1);
    expect(schemaRepoMock.load).toHaveBeenCalledWith(DEFAULT_CHECKLIST_CATALOG_REQUEST);
    expect(checklistState.schema()).toEqual(MOCK_SCHEMA);

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelectorAll('app-full-grid-preview')).toHaveLength(0);
    expect(hostEl.querySelector('.export-page__preview-empty')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="export-read-header"]')).toBeNull();

    TestBed.inject(AccessibilityService).toggleReadAloudIcons();
    fixture.detectChanges();
    expect(hostEl.querySelector('[data-testid="export-read-header"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="export-read-step1"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="export-read-step2"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="export-read-step3"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="export-read-step4"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="export-read-preview-empty"]')).not.toBeNull();

    const pngBtn = hostEl.querySelector<HTMLButtonElement>('button[data-action="png"]')!;
    expect(pngBtn.disabled).toBe(true);
    expect(pngBtn.classList.contains('export-toolbar__btn--ready')).toBe(false);

    hostEl.querySelector<HTMLButtonElement>('button[data-layout="modern"]')?.click();
    await fixture.whenStable();

    expect(pngBtn.disabled).toBe(false);
    expect(pngBtn.classList.contains('export-toolbar__btn--ready')).toBe(true);
    expect(hostEl.querySelector('.export-page__preview-empty')).toBeNull();

    const previews = hostEl.querySelectorAll('app-full-grid-preview');
    expect(previews).toHaveLength(2);

    const offscreen = hostEl.querySelector<HTMLElement>('.export-page__capture-surface')!;
    expect(offscreen).not.toBeNull();
    expect(offscreen.querySelector('.full-grid-preview--print')).not.toBeNull();
  });

  it('should skip schema repository fetch when schema is already initialized in ChecklistStateService', async () => {
    checklistState.initializeSchema(MOCK_SCHEMA);
    await createPage();

    expect(schemaRepoMock.load).not.toHaveBeenCalled();
  });

  // Cenário: checklist da Edição Completa com resposta numa pergunta só da Completa.
  // Objetivo: a prévia usa o catálogo da Completa e mostra o rótulo da edição; o rascunho JSON leva o versionType (RC-34).
  it('should export the Complete edition catalog with the edition label and the versionType', async () => {
    checklistState.initializeSchema(buildCompleteEditionSchema());
    checklistState.setVersionType(ChecklistVersionType.Complete);
    checklistState.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('button[data-layout="modern"]')?.click();
    await fixture.whenStable();

    expect(schemaRepoMock.load).not.toHaveBeenCalled();
    expect(fixture.componentInstance['previewTexts']()?.editionLabel).toBe('Edição Completa');
    expect(hostEl.querySelector('[data-testid="preview-edition"]')?.textContent).toContain(
      'Edição Completa',
    );
    expect(
      hostEl.querySelector(`[data-item-id="${EDITION_COMPLETE_ONLY_ITEM_ID}"]`),
    ).not.toBeNull();

    hostEl
      .querySelector<HTMLButtonElement>('app-export-backup button[data-action="json"]')
      ?.click();
    await fixture.whenStable();
    const [draftBlob] = fileDownloadMock.downloadBlob.mock.calls[0] as [Blob, string];
    const draft = JSON.parse(await draftBlob.text()) as { versionType: number };
    expect(draft.versionType).toBe(ChecklistVersionType.Complete);
  });

  it('should display an error state and allow retrying when schema loading fails', async () => {
    schemaRepoMock.load
      .mockReturnValueOnce(throwError(() => new Error('Network failure')))
      .mockReturnValueOnce(of(MOCK_SCHEMA));

    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.export-page__error')).not.toBeNull();

    const retryBtn = hostEl.querySelector<HTMLButtonElement>('.export-page__retry-btn')!;
    retryBtn.click();
    await fixture.whenStable();

    expect(schemaRepoMock.load).toHaveBeenCalledTimes(2);
    expect(checklistState.schema()).toEqual(MOCK_SCHEMA);
    expect(hostEl.querySelector('.export-page__error')).toBeNull();
  });

  it('should navigate back to /checklist when fresh or /checklist/fill when checklist state is confirmed/populated', async () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('button[data-action="back"]')?.click();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist']);

    checklistState.confirmStartMode('stepper');
    hostEl.querySelector<HTMLButtonElement>('button[data-action="back"]')?.click();
    expect(navigateSpy).toHaveBeenCalledWith(['/checklist', 'fill']);
  });

  it('should capture the offscreen container for the modern JPEG export and display a success snackbar', async () => {
    const successSpy = jest.spyOn(feedbackHost, 'success');
    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('button[data-layout="modern"]')?.click();
    await fixture.whenStable();

    const offscreen = hostEl.querySelector<HTMLElement>('.export-page__capture-surface')!;

    hostEl.querySelector<HTMLButtonElement>('button[data-action="png"]')?.click();
    await fixture.whenStable();

    expect(canvasRendererMock).toHaveBeenCalledWith(offscreen);
    expect(pngRendererMock).not.toHaveBeenCalled();
    expect(fileDownloadMock.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.stringMatching(/^kink-consent-checklist-modern-\d{4}-\d{2}-\d{2}\.jpg$/),
    );
    expect(successSpy).toHaveBeenCalledWith(
      expect.stringContaining('Arquivo exportado com sucesso.'),
      expect.objectContaining({ actionLabel: 'OK', duration: 4000 }),
    );
  });

  it('should show an error snackbar when PNG export fails', async () => {
    canvasRendererMock.mockRejectedValueOnce(new Error('PNG render crashed'));
    const errorSpy = jest.spyOn(feedbackHost, 'error');
    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('button[data-layout="modern"]')?.click();
    await fixture.whenStable();

    hostEl.querySelector<HTMLButtonElement>('button[data-action="png"]')?.click();
    await fixture.whenStable();

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('PNG render crashed'),
      expect.objectContaining({ actionLabel: 'OK', duration: 5000 }),
    );
  });

  it('should export PDF, JSON draft, CSV, and XLSX with success snackbars respecting selected layout', async () => {
    const successSpy = jest.spyOn(feedbackHost, 'success');
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('button[data-layout="modern"]')?.click();
    await fixture.whenStable();

    hostEl.querySelector<HTMLButtonElement>('button[data-action="pdf"]')?.click();
    await fixture.whenStable();
    expect(pdfLoaderMock).toHaveBeenCalledTimes(1);
    expect(pdfDownloadMock).toHaveBeenCalledWith(
      expect.stringMatching(/^kink-consent-checklist-modern-\d{4}-\d{2}-\d{2}\.pdf$/),
    );

    hostEl.querySelector<HTMLButtonElement>('button[data-action="json"]')?.click();
    await fixture.whenStable();
    expect(fileDownloadMock.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.stringMatching(/^kink-consent-draft-\d{4}-\d{2}-\d{2}\.json$/),
    );

    hostEl.querySelector<HTMLButtonElement>('button[data-action="csv"]')?.click();
    await fixture.whenStable();
    expect(fileDownloadMock.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.stringMatching(/^kink-consent-checklist-modern-\d{4}-\d{2}-\d{2}\.csv$/),
    );
    const [csvBlob] = fileDownloadMock.downloadBlob.mock.calls[1] as [Blob, string];
    expect(csvBlob.type).toContain('text/csv');
    if (typeof csvBlob.arrayBuffer === 'function') {
      const bomBytes = Array.from(new Uint8Array(await csvBlob.arrayBuffer()).slice(0, 3));
      expect(bomBytes).toEqual([0xef, 0xbb, 0xbf]);
    }
    const csvContent = await csvBlob.text();
    expect(csvContent).not.toContain('Group_ID');
    expect(csvContent).toContain('Segurança');
    expect(csvContent).toContain('Bondage');
    expect(csvContent).toContain('Prática / Item,Ativo,Passivo');
    expect(csvContent).toContain('Cordas,Gosto,Não respondido');

    hostEl.querySelector<HTMLButtonElement>('button[data-layout="classic"]')?.click();
    await fixture.whenStable();

    hostEl.querySelector<HTMLButtonElement>('button[data-action="xlsx"]')?.click();
    await fixture.whenStable();
    expect(fileDownloadMock.downloadBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      expect.stringMatching(/^kink-consent-checklist-classic-\d{4}-\d{2}-\d{2}\.xlsx$/),
    );

    expect(successSpy).toHaveBeenCalledTimes(4);
  });

  it('should switch preview and PNG capture container between modern and classic layouts', async () => {
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.export-page__capture-surface')).toBeNull();
    expect(hostEl.querySelector('.export-page__preview-empty')).not.toBeNull();

    const modernCard = hostEl.querySelector<HTMLButtonElement>('button[data-layout="modern"]')!;
    const classicCard = hostEl.querySelector<HTMLButtonElement>('button[data-layout="classic"]')!;
    modernCard.click();
    await fixture.whenStable();

    let captureSurface = hostEl.querySelector<HTMLElement>('.export-page__capture-surface')!;
    expect(captureSurface.classList.contains('export-page__capture-surface--classic')).toBe(false);
    expect(hostEl.querySelector('.export-page__preview .full-grid-preview--classic')).toBeNull();

    classicCard.click();
    await fixture.whenStable();

    captureSurface = hostEl.querySelector<HTMLElement>('.export-page__capture-surface')!;
    expect(captureSurface.classList.contains('export-page__capture-surface--classic')).toBe(true);
    expect(
      hostEl.querySelector('.export-page__preview .full-grid-preview--classic'),
    ).not.toBeNull();
    expect(captureSurface.querySelector('.full-grid-preview--classic')).not.toBeNull();

    hostEl.querySelector<HTMLButtonElement>('button[data-action="png"]')?.click();
    await fixture.whenStable();
    expect(fileDownloadMock.downloadDataUrl).toHaveBeenCalledWith(
      'data:image/png;base64,EXPORTED',
      expect.stringMatching(/^kink-consent-checklist-classic-\d{4}-\d{2}-\d{2}\.png$/),
    );
  });

  it('should trigger window.print with layout-tagged document title and restore original title afterwards', async () => {
    checklistState.setItemAnswer('item_rope', { primaryScale: ChecklistScaleLevelType.Enjoy });
    await createPage();

    const originalTitle = document.title;
    let titleDuringPrint = '';
    const printSpy = jest.spyOn(window, 'print').mockImplementation(() => {
      titleDuringPrint = document.title;
    });

    const hostEl = fixture.nativeElement as HTMLElement;
    const printBtn = hostEl.querySelector<HTMLButtonElement>('button[data-action="print"]')!;
    expect(printBtn.disabled).toBe(true);

    hostEl.querySelector<HTMLButtonElement>('button[data-layout="classic"]')?.click();
    await fixture.whenStable();

    expect(printBtn.disabled).toBe(false);
    expect(printBtn.classList.contains('export-toolbar__btn--ready')).toBe(true);

    printBtn.click();
    await fixture.whenStable();

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(titleDuringPrint).toMatch(/^kink-consent-checklist-classic-\d{4}-\d{2}-\d{2}$/);
    expect(document.title).toBe(originalTitle);
  });

  it('should allow exporting the JSON backup before choosing a visual layout, without a restore action', async () => {
    checklistState.setItemAnswer('item_safeword', { selectedOption: 'opt_traffic' });
    checklistState.setItemAnswer('item_rope', {
      primaryScale: ChecklistScaleLevelType.Enjoy,
      secondaryScale: ChecklistScaleLevelType.HardLimit,
    });

    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.textContent).toContain('3. Backup');
    expect(
      hostEl.querySelector('app-export-actions-toolbar button[data-action="json"]'),
    ).toBeNull();
    expect(
      hostEl.querySelector('app-export-actions-toolbar button[data-action="import-json"]'),
    ).toBeNull();
    expect(hostEl.querySelector('button[data-action="import-json"]')).toBeNull();
    expect(hostEl.querySelector('input[type="file"]')).toBeNull();

    const jsonBtn = hostEl.querySelector<HTMLButtonElement>(
      'app-export-backup button[data-action="json"]',
    )!;
    expect(jsonBtn).not.toBeNull();
    expect(jsonBtn.disabled).toBe(false);

    jsonBtn.click();
    await fixture.whenStable();

    const [exportedBlob, exportedName] = fileDownloadMock.downloadBlob.mock.calls[0] as [
      Blob,
      string,
    ];
    expect(exportedName).toMatch(/^kink-consent-draft-\d{4}-\d{2}-\d{2}\.json$/);
    const exportedJsonText = await exportedBlob.text();

    expect(Object.keys(JSON.parse(exportedJsonText).answers)).toHaveLength(2);
  });

  it('should include profileSection in PDF/CSV/XLSX when authenticated toggle is enabled and abort if profile missing', async () => {
    const authService = TestBed.inject(AuthService);
    jest.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    const profileApi = TestBed.inject(ProfileApiService);
    const getProfileSpy = jest.spyOn(profileApi, 'getProfile').mockReturnValue(
      of({
        id: 1,
        displayName: 'Luna',
        roles: ['top'],
        painTolerance: 'medium',
        theoreticalExperience: '0_3',
        theoreticalExperienceYears: null,
        practicalExperience: 'none',
        practicalExperienceYears: null,
        relationshipTypes: [{ kind: 'monogamy', customText: null }],
        locations: [{ kind: 'private', customText: null }],
        interestCategories: [{ kind: 'bondage', customText: null }],
        accountKind: 'General',
        planTier: 'Free',
        createdAt: '2026-12-05T12:00:00.000Z',
        updatedAt: '2026-12-05T12:00:00.000Z',
      }),
    );

    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    const toggle = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="export-include-profile-toggle"]',
    )!;
    expect(toggle.disabled).toBe(false);
    expect(toggle.checked).toBe(false);

    toggle.click();
    await fixture.whenStable();
    fixture.detectChanges();

    hostEl.querySelector<HTMLButtonElement>('button[data-layout="modern"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const previewText =
      hostEl.querySelector('[data-testid="profile-interests-preview"]')?.textContent ?? '';
    expect(previewText).toContain('Bondage');
    expect(previewText).not.toContain('Luna');
    expect(previewText).not.toContain('Papéis');
    expect(previewText).not.toContain('Teórica');
    expect(previewText).not.toContain('Prática');
    expect(fixture.componentInstance['previewTexts']()?.profileSection?.title).toBe('Interesses');

    // Simula perfil removido antes do export -> aborta com feedback de erro
    const feedback = TestBed.inject(UiFeedbackHostService);
    const errorSpy = jest.spyOn(feedback, 'error');
    getProfileSpy.mockReturnValue(of(null));
    hostEl.querySelector<HTMLButtonElement>('button[data-action="pdf"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(errorSpy).toHaveBeenCalledWith(
      'Complete seu perfil antes de exportar.',
      expect.any(Object),
    );
  });

  it('should unify profile toggle under export step 2 for both exports and sharing without duplicate in share panel', async () => {
    const authService = TestBed.inject(AuthService);
    jest.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    const autosaveService = TestBed.inject(ChecklistAutosaveService);
    jest.spyOn(autosaveService, 'isServerCompleted').mockReturnValue(true);
    jest.spyOn(autosaveService, 'hasUnsavedChanges').mockReturnValue(false);
    const generateShareSpy = jest
      .spyOn(autosaveService, 'generateShareToken')
      .mockResolvedValue(true);
    const profileApi = TestBed.inject(ProfileApiService);
    jest.spyOn(profileApi, 'getProfile').mockReturnValue(
      of({
        id: 1,
        displayName: 'Luna',
        roles: ['top'],
        painTolerance: 'medium',
        theoreticalExperience: '0_3',
        theoreticalExperienceYears: null,
        practicalExperience: 'none',
        practicalExperienceYears: null,
        relationshipTypes: [{ kind: 'monogamy', customText: null }],
        locations: [{ kind: 'private', customText: null }],
        interestCategories: [{ kind: 'bondage', customText: null }],
        accountKind: 'General',
        planTier: 'Free',
        createdAt: '2026-12-05T12:00:00.000Z',
        updatedAt: '2026-12-05T12:00:00.000Z',
        includeProfileInShareByDefault: true,
      }),
    );

    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    const exportToggle = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="export-include-profile-toggle"]',
    )!;
    const shareToggle = hostEl.querySelector('[data-testid="share-include-profile-toggle"]');
    expect(exportToggle.checked).toBe(true);
    expect(shareToggle).toBeNull();

    exportToggle.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(exportToggle.checked).toBe(false);

    hostEl.querySelector<HTMLButtonElement>('[data-action="generate"]')?.click();
    await fixture.whenStable();
    expect(generateShareSpy).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ includeProfile: false }),
    );
  });

  it('should show checked disabled toggle and update CTA when active share does not yet include profile', async () => {
    const authService = TestBed.inject(AuthService);
    jest.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    const autosaveService = TestBed.inject(ChecklistAutosaveService);
    jest.spyOn(autosaveService, 'isShareEnabled').mockReturnValue(true);
    jest.spyOn(autosaveService, 'shareIncludeProfile').mockReturnValue(false);
    const generateShareSpy = jest
      .spyOn(autosaveService, 'generateShareToken')
      .mockResolvedValue(true);
    const profileApi = TestBed.inject(ProfileApiService);
    jest.spyOn(profileApi, 'getProfile').mockReturnValue(
      of({
        id: 1,
        displayName: 'Luna',
        roles: ['top'],
        painTolerance: 'medium',
        theoreticalExperience: '0_3',
        theoreticalExperienceYears: null,
        practicalExperience: 'none',
        practicalExperienceYears: null,
        relationshipTypes: [{ kind: 'monogamy', customText: null }],
        locations: [{ kind: 'private', customText: null }],
        interestCategories: [{ kind: 'bondage', customText: null }],
        accountKind: 'General',
        planTier: 'Free',
        createdAt: '2026-12-05T12:00:00.000Z',
        updatedAt: '2026-12-05T12:00:00.000Z',
        includeProfileInShareByDefault: true,
      }),
    );

    await createPage();

    const hostEl = fixture.nativeElement as HTMLElement;
    const exportToggle = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="export-include-profile-toggle"]',
    )!;
    expect(exportToggle.checked).toBe(true);
    expect(exportToggle.disabled).toBe(true);
    expect(
      hostEl.querySelector('[data-testid="export-share-pending-profile-banner"]'),
    ).not.toBeNull();

    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="export-sync-share-profile-btn"]')
      ?.click();
    await fixture.whenStable();

    expect(generateShareSpy).toHaveBeenCalledWith(false, { includeProfile: true });
  });

  // Cenário: FE-T03 e FE-T14 na export-page — alternar exportação em link ativo e tratar falha.
  // Objetivo: Enviar só allowPartnerExport e incrementar nonce de erro quando a API falhar.
  it('should send only allowPartnerExport on toggle and bump error nonce on failure', async () => {
    // Arrange
    const authService = TestBed.inject(AuthService);
    jest.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    const autosaveService = TestBed.inject(ChecklistAutosaveService);
    jest.spyOn(autosaveService, 'isShareEnabled').mockReturnValue(true);
    jest
      .spyOn(autosaveService, 'shareToken')
      .mockReturnValue('11111111-1111-4111-8111-111111111111');
    const generateShareSpy = jest
      .spyOn(autosaveService, 'generateShareToken')
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const errorSpy = jest.spyOn(feedbackHost, 'error');

    await createPage();

    // Act — sucesso
    await fixture.componentInstance['onUpdateShareAllowPartnerExport'](false);
    // Act — falha
    await fixture.componentInstance['onUpdateShareAllowPartnerExport'](true);

    // Assert
    expect(generateShareSpy).toHaveBeenNthCalledWith(1, false, { allowPartnerExport: false });
    expect(generateShareSpy).toHaveBeenNthCalledWith(2, false, { allowPartnerExport: true });
    expect(fixture.componentInstance['allowPartnerExportErrorNonce']()).toBe(1);
    expect(errorSpy).toHaveBeenCalledWith('Erro ao atualizar permissão.', expect.any(Object));
  });

  // Cenário: FE-T11 — Dono continua podendo imprimir em /checklist/export mesmo com link bloqueado.
  // Objetivo: Confirmar que shareAllowPartnerExport=false não bloqueia as ações do dono.
  it('should still allow owner print on export page when shareAllowPartnerExport is false', async () => {
    // Arrange
    const printSpy = jest.spyOn(window, 'print').mockImplementation(() => undefined);
    const autosaveService = TestBed.inject(ChecklistAutosaveService);
    jest.spyOn(autosaveService, 'shareAllowPartnerExport').mockReturnValue(false);

    await createPage();
    fixture.componentInstance['previewLayout'].set('modern');
    fixture.detectChanges();

    // Act
    await fixture.componentInstance['onPrint']();

    // Assert
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
  // Cenário: "Salvar" antes de compartilhar com a conta ainda sendo consultada.
  // Objetivo: avisar em vez de o botão não fazer nada.
  it('should warn when saving while the account is being consulted', async () => {
    await createPage();
    const autosaveService = TestBed.inject(ChecklistAutosaveService);
    jest.spyOn(autosaveService, 'saveNow').mockResolvedValue(false);
    Object.defineProperty(autosaveService, 'isRestoringRemote', { value: signal(true) });
    const errorSpy = jest.spyOn(feedbackHost, 'error');

    await fixture.componentInstance['onSavePendingBeforeShare']();

    expect(errorSpy).toHaveBeenCalledWith(expect.any(String), expect.anything());
  });

  // Cenário: imagem gerada no iPhone, com a entrega resolvida depois (diálogo ou folha do sistema).
  // Objetivo: liberar o indicador de ocupado na hora e só avisar conforme o desfecho real.
  it.each([
    ['delivered', 1, 0],
    ['cancelled', 0, 0],
    ['failed', 0, 1],
    ['unsupported', 0, 1],
  ] as const)(
    'should settle a pending PNG delivery reported as %s',
    async (status, successCalls, errorCalls) => {
      // Arrange
      let settle: (value: string) => void = () => undefined;
      fileDownloadMock.downloadBlob.mockReturnValue(
        new Promise<string>((resolve) => (settle = resolve)),
      );
      await createPage();
      fixture.componentInstance['previewLayout'].set('modern');
      await fixture.whenStable();
      const successSpy = jest.spyOn(feedbackHost, 'success');
      const errorSpy = jest.spyOn(feedbackHost, 'error');

      // Act
      await fixture.componentInstance['onExportPng']();

      // Assert
      expect(fixture.componentInstance['busyFormat']()).toBeNull();
      expect(successSpy).not.toHaveBeenCalled();
      expect(errorSpy).not.toHaveBeenCalled();

      settle(status);
      await fixture.whenStable();

      expect(successSpy).toHaveBeenCalledTimes(successCalls);
      expect(errorSpy).toHaveBeenCalledTimes(errorCalls);
    },
  );

  // Cenário: estilo Moderno ou Clássico escolhido na página de exportação.
  // Objetivo: nenhuma opção, preset ou ajuste aparece; a pessoa só baixa.
  it.each(['modern', 'classic'] as const)(
    'should offer no options or presets with the %s layout',
    async (layout) => {
      // Arrange
      await createPage();
      const hostEl = fixture.nativeElement as HTMLElement;

      // Act
      hostEl.querySelector<HTMLButtonElement>(`button[data-layout="${layout}"]`)?.click();
      await fixture.whenStable();

      // Assert
      expect(
        hostEl.querySelector(
          'app-export-options-panel, app-export-summary-card, app-export-carousel-card, [data-preset], select, input[type="radio"], input[type="range"]',
        ),
      ).toBeNull();
    },
  );

  // Cenário: Visualização Moderna escolhida.
  // Objetivo: prévia e superfície de captura usam 2 colunas, com a captura na largura de 2 colunas.
  it('should render the preview and the capture surface in two columns', async () => {
    // Arrange
    await createPage();
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    hostEl.querySelector<HTMLButtonElement>('button[data-layout="modern"]')?.click();
    await fixture.whenStable();

    // Assert
    const previews = hostEl.querySelectorAll('app-full-grid-preview');
    expect(previews).toHaveLength(2);
    previews.forEach((preview) =>
      expect(preview.querySelectorAll('.full-grid-preview__column')).toHaveLength(2),
    );
    expect(
      hostEl.querySelector('.export-page__capture-surface--modern app-full-grid-preview'),
    ).not.toBeNull();
  });

  describe('Simplified edition with a skipped question', () => {
    const skippedScale = ChecklistScaleLevelType.NotApplicable;
    const simplifiedSchema: ChecklistSchema = {
      ...MOCK_SCHEMA,
      versionType: ChecklistVersionType.Simplified,
      scales: [{ ...MOCK_SCHEMA.scales[0], id: skippedScale, order: 0 }, ...MOCK_SCHEMA.scales],
      groups: [MOCK_SCHEMA.groups[1]],
    };

    const openSkippedPage = async (): Promise<void> => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('pt-BR', loadLocaleBundle('pt-BR').mergedUi as never);
      translate.use('pt-BR');
      TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).saveExportLayout('modern');
      checklistState.initializeSchema(simplifiedSchema);
      checklistState.setVersionType(ChecklistVersionType.Simplified);
      checklistState.setItemAnswer('item_rope', {
        primaryScale: skippedScale,
        secondaryScale: skippedScale,
      });
      await createPage();
    };

    // Cenário: Simplificada com uma pergunta pulada.
    // Objetivo: as prévias mostram "Não respondido" e nunca "Não se aplica".
    it('should preview the skipped question as not answered', async () => {
      // Arrange
      await openSkippedPage();

      // Act
      const previews = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('app-full-grid-preview'),
      );

      // Assert
      expect(previews).toHaveLength(2);
      for (const preview of previews) {
        const cells = preview.querySelectorAll('[data-item-id="item_rope"] .preview-unanswered');
        expect(Array.from(cells, (cell) => cell.textContent?.trim())).toEqual([
          'Não respondido',
          'Não respondido',
        ]);
        expect(preview.textContent).not.toContain('Não se aplica');
      }
    });

    // Cenário: exportação em PDF, CSV e XLSX da Simplificada com pergunta pulada.
    // Objetivo: os exportadores recebem escalas sem o nível 0 e linhas "Não respondido".
    it('should send results without the skip level to PDF, CSV and XLSX', async () => {
      // Arrange
      await openSkippedPage();
      const pdfSpy = jest
        .spyOn(TestBed.inject(PdfExportService), 'exportPdf')
        .mockResolvedValue({ format: 'pdf', filename: 'a.pdf', success: true });
      const csvSpy = jest
        .spyOn(TestBed.inject(CsvExportService), 'exportCsvInBackground')
        .mockResolvedValue({ format: 'csv', filename: 'a.csv', success: true });
      const xlsxSpy = jest
        .spyOn(TestBed.inject(XlsxExportService), 'exportXlsx')
        .mockResolvedValue({ format: 'xlsx', filename: 'a.xlsx', success: true });

      // Act
      await fixture.componentInstance['onExportPdf']();
      await fixture.componentInstance['onExportCsv']();
      await fixture.componentInstance['onExportXlsx']();

      // Assert
      const outputs = [
        { schema: pdfSpy.mock.calls[0][0], rows: pdfSpy.mock.calls[0][1] },
        { schema: csvSpy.mock.calls[0][2]?.schema, rows: csvSpy.mock.calls[0][0] },
        { schema: xlsxSpy.mock.calls[0][0], rows: xlsxSpy.mock.calls[0][1] },
      ];
      for (const { schema, rows } of outputs) {
        expect(schema?.scales.map((scale) => scale.id)).not.toContain(skippedScale);
        expect(rows).toEqual([
          expect.objectContaining({
            primaryValueLabel: 'Não respondido',
            secondaryValueLabel: 'Não respondido',
          }),
        ]);
      }
    });

    // Cenário: backup JSON da Simplificada com pergunta pulada.
    // Objetivo: o rascunho mantém o 0 gravado por Pular.
    it('should keep the skip level in the JSON backup', async () => {
      // Arrange
      await openSkippedPage();

      // Act
      fixture.componentInstance['onExportJson']();
      const [draftBlob] = fileDownloadMock.downloadBlob.mock.calls[0] as [Blob, string];
      const draft = JSON.parse(await draftBlob.text()) as {
        answers: Record<string, { primaryScale?: number; secondaryScale?: number }>;
      };

      // Assert
      expect(draft.answers['item_rope'].primaryScale).toBe(skippedScale);
      expect(draft.answers['item_rope'].secondaryScale).toBe(skippedScale);
    });
  });

  describe('remembered summary style', () => {
    const preferences = () => TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
    const card = (layout: string): HTMLButtonElement =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        `button[data-layout="${layout}"]`,
      )!;
    const pngButton = (): HTMLButtonElement =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        'button[data-action="png"]',
      )!;
    const pressed = (): (string | null)[] =>
      ['modern', 'classic'].map((layout) => card(layout).getAttribute('aria-pressed'));

    // Cenário: quem nunca escolheu um estilo abre a exportação.
    // Objetivo: nada selecionado e exportação bloqueada.
    it('should select nothing without a saved preference', async () => {
      // Arrange
      expect(preferences().getExportLayout()).toBeNull();

      // Act
      await createPage();

      // Assert
      expect(pressed()).toEqual(['false', 'false']);
      expect(pngButton().disabled).toBe(true);
    });

    // Cenário: a tela é reaberta com um estilo salvo.
    // Objetivo: estilo selecionado, prévia e exportação liberadas, sem telemetria.
    it.each([
      ['modern', ['true', 'false']],
      ['classic', ['false', 'true']],
    ] as const)('should restore the saved %s style without telemetry', async (layout, expected) => {
      // Arrange
      preferences().saveExportLayout(layout);
      const trackSpy = jest.spyOn(TestBed.inject(TelemetryService), 'trackEvent');

      // Act
      await createPage();

      // Assert
      expect(pressed()).toEqual(expected);
      expect(pngButton().disabled).toBe(false);
      expect(
        (fixture.nativeElement as HTMLElement).querySelector('app-full-grid-preview'),
      ).not.toBeNull();
      expect(trackSpy).not.toHaveBeenCalledWith('export_layout_selected', expect.anything());
    });

    // Cenário: a pessoa escolhe a Clássica.
    // Objetivo: a escolha fica salva para a próxima abertura.
    it('should save the clicked style', async () => {
      // Arrange
      await createPage();

      // Act
      card('classic').click();
      await fixture.whenStable();

      // Assert
      expect(preferences().getExportLayout()).toBe('classic');
    });

    // Cenário: a identidade muda com a tela aberta.
    // Objetivo: o estilo acompanha a conta, inclusive quando ela nunca escolheu.
    it('should follow the style of the active identity', async () => {
      // Arrange
      preferences().saveExportLayout('modern');
      await createPage();
      const scope = TestBed.inject(StorageScopeService);

      // Act
      scope.activate(19);
      await fixture.whenStable();
      const account = pressed();
      scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
      await fixture.whenStable();

      // Assert
      expect(account).toEqual(['false', 'false']);
      expect(pressed()).toEqual(['true', 'false']);
    });
  });
});
