import { TranslateService } from '@ngx-translate/core';
import { loadLocaleBundle } from '../../../../core/testing/i18n-bundles.fixtures';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import {
  fixtureUid,
  buildCompleteEditionSchema,
  buildGroup,
  buildSchema,
  EDITION_COMPLETE_ONLY_ITEM_ID,
} from '../../../../core/testing/checklist-schema.fixtures';
import { loadCompleteSchema } from '../../../../core/testing/complete-catalog.fixtures';
import { projectSimplifiedCatalog } from '../../../../core/utils/simplified-catalog.helper';
import {
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../../core/models/enums';
import { ChecklistCatalogRequest } from '../../../../core/repositories';
import { ChecklistSchema, SupportedLanguage } from '../../../../core/models';
import {
  API_BASE_URL,
  BackgroundTaskWorkerService,
  ChecklistCatalogService,
  I18nService,
  TelemetryService,
  UiFeedbackHostService,
} from '../../../../core/services';
import {
  CsvExportService,
  PdfExportService,
  PngExportService,
  XlsxExportService,
} from '../../../export/services';
import { SharedChecklistPageComponent } from './shared-checklist-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

const MOCK_SCHEMA = buildSchema({
  groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
});

const COMPLETE_SCHEMA = buildCompleteEditionSchema();
const REAL_COMPLETE_SCHEMA = loadCompleteSchema();
const SIMPLIFIED_SCHEMA = projectSimplifiedCatalog(REAL_COMPLETE_SCHEMA);
/** Pergunta incluída na Completa depois do catálogo original; no link antigo aparece sem resposta. */
const NEW_COMPLETE_ITEM_ID = 'item_erotic_humiliation';

describe('SharedChecklistPageComponent', () => {
  let fixture: ComponentFixture<SharedChecklistPageComponent>;
  let httpMock: HttpTestingController;
  let meta: Meta;
  let loadMock: jest.Mock<Observable<ChecklistSchema>, [ChecklistCatalogRequest?]>;
  let activateMock: jest.Mock;

  beforeEach(async () => {
    loadMock = jest.fn((request?: ChecklistCatalogRequest) =>
      of(request?.versionType === ChecklistVersionType.Complete ? COMPLETE_SCHEMA : MOCK_SCHEMA),
    );
    activateMock = jest.fn();
    await TestBed.configureTestingModule({
      imports: [SharedChecklistPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: '' },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) =>
                  key === 'token' ? '11111111-1111-4111-8111-111111111111' : null,
              },
              queryParamMap: {
                get: (key: string) => (key === 'layout' ? 'classic' : null),
              },
            },
          },
        },
        {
          provide: ChecklistCatalogService,
          useValue: { load: loadMock, activate: activateMock, current: () => MOCK_SCHEMA },
        },
      ],
    }).compileComponents();
    clearBrowserStorage();

    meta = TestBed.inject(Meta);
    meta.updateTag({ name: 'robots', content: 'index, follow' });
    meta.updateTag({ name: 'referrer', content: 'strict-origin-when-cross-origin' });

    fixture = TestBed.createComponent(SharedChecklistPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    clearBrowserStorage();
    meta.removeTag('name="robots"');
    meta.removeTag('name="referrer"');
    jest.restoreAllMocks();
  });

  it('should load shared checklist and use classic layout from query param', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne(
      '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
    );
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();

    expect(fixture.componentInstance['selectedLayout']()).toBe('classic');
    expect(fixture.componentInstance['status']()).toBe('ready');
    expect(fixture.componentInstance['owner']()).toBe('user.kink');
    expect(fixture.componentInstance['previewTexts']()?.owner).toBe('user.kink');
    expect(fixture.nativeElement.querySelector('[data-testid="shared-owner-card"]')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="profile-interests-preview"]'),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-owner"]')?.textContent,
    ).toContain('user.kink');
    expect(fixture.nativeElement.querySelector('[data-action="back"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Backup');
    expect(fixture.componentInstance['styleStepExpanded']()).toBe(false);
    expect(fixture.componentInstance['exportStepExpanded']()).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-layout="modern"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-export-actions-toolbar')).toBeNull();

    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('[data-testid="shared-style-step-toggle"]')!.click();
    fixture.detectChanges();
    expect(hostEl.querySelector('[data-layout="modern"]')).not.toBeNull();

    hostEl.querySelector<HTMLButtonElement>('[data-testid="shared-export-step-toggle"]')!.click();
    fixture.detectChanges();
    expect(hostEl.querySelector('app-export-actions-toolbar')).not.toBeNull();
  });

  // Cenário: link público com uma recusa de valor 0 numa pergunta de texto.
  // Objetivo: a página compartilhada mostra o rótulo no idioma do checklist.
  it('should show the opt-out label on the shared link', () => {
    // Arrange
    loadMock.mockReturnValue(
      of(
        buildSchema({
          groups: [
            buildGroup({
              id: 'group_rope',
              items: [{ id: 'item_notes', type: ChecklistQuestionType.RestrictedText }],
            }),
          ],
        }),
      ),
    );
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      loadLocaleBundle('pt-BR').mergedUi as never,
      true,
    );
    TestBed.inject(TranslateService).use('pt-BR');
    fixture.detectChanges();

    // Act
    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '2.0',
        language: 'pt-BR',
        answersJson: JSON.stringify({
          formatVersion: 3,
          answers: { [fixtureUid('question', 'item_notes')]: { optOut: 0 } },
        }),
        completedAtUtc: '2026-12-24T12:00:00.000Z',
        updatedAt: '2026-12-24T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();

    // Assert
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-item-id="item_notes"]')
        ?.textContent,
    ).toContain('Não se aplica');
  });

  it.each([
    ['v1 payload keyed by legacy id', '{"item_rope":{"primaryScale":"enjoy"}}'],
    [
      'v2 payload keyed by question UID',
      JSON.stringify({
        formatVersion: 2,
        answers: {
          [fixtureUid('question', 'item_rope')]: {
            questionUid: fixtureUid('question', 'item_rope'),
            legacyId: 'item_rope',
            primaryScale: 'enjoy',
          },
        },
      }),
    ],
  ])('should read the answers from a %s', (_label, answersJson) => {
    // Cenário: o link compartilhado traz o payload v1 (legado) ou v2 (por UID).
    // Objetivo: ambos viram respostas chaveadas pelo ID legado.
    fixture.detectChanges();

    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '2.0',
        language: 'pt-BR',
        answersJson,
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'user.kink',
      },
    });

    const answers = fixture.componentInstance['answers']();
    expect(Object.keys(answers)).toEqual(['item_rope']);
    expect(answers['item_rope'].primaryScale).toBe(ChecklistScaleLevelType.Enjoy);
  });

  // Cenário: o link compartilhado é de uma checklist da Edição Completa e o catálogo ativo do visitante é outro.
  // Objetivo: carregar o catálogo da Completa sem ativá-lo, ler as respostas só da Completa e mostrar o rótulo da edição (RC-34).
  it('should load the Complete catalog for a Complete link without activating it', () => {
    // Arrange
    fixture.detectChanges();

    // Bundle real: sem ele o texto padrão esconderia um rótulo de edição errado.
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      loadLocaleBundle('pt-BR').mergedUi as never,
      true,
    );
    TestBed.inject(TranslateService).use('pt-BR');

    // Act
    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '2.0',
        versionType: ChecklistVersionType.Complete,
        language: 'pt-BR',
        answersJson: JSON.stringify({
          formatVersion: 2,
          answers: {
            [fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID)]: {
              questionUid: fixtureUid('question', EDITION_COMPLETE_ONLY_ITEM_ID),
              legacyId: EDITION_COMPLETE_ONLY_ITEM_ID,
              primaryScale: 'enjoy',
            },
          },
        }),
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();

    // Assert
    const instance = fixture.componentInstance;
    expect(loadMock).toHaveBeenCalledTimes(1);
    expect(loadMock.mock.calls[0][0]?.versionType).toBe(ChecklistVersionType.Complete);
    expect(activateMock).not.toHaveBeenCalled();
    expect(instance['schema']()).toBe(COMPLETE_SCHEMA);
    expect(Object.keys(instance['answers']())).toEqual([EDITION_COMPLETE_ONLY_ITEM_ID]);
    expect(instance['previewTexts']()?.editionLabel).toBe('Edição Completa');
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-edition"]')?.textContent,
    ).toContain('Edição Completa');
  });

  // Cenário: link da Completa publicado antes da pergunta nova; o catálogo atual já a inclui.
  // Objetivo: a pergunta nova aparece como "não respondido", sem derrubar o link.
  it('should show not answered for a new Complete question missing from the shared answers', () => {
    // Arrange
    loadMock.mockReturnValue(of(REAL_COMPLETE_SCHEMA));
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      loadLocaleBundle('pt-BR').mergedUi as never,
      true,
    );
    TestBed.inject(TranslateService).use('pt-BR');
    fixture.detectChanges();

    // Act
    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        language: 'pt-BR',
        answersJson: JSON.stringify({ formatVersion: 2, answers: {} }),
        updatedAt: '2026-12-27T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();

    // Assert
    const hostEl = fixture.nativeElement as HTMLElement;
    const row = hostEl.querySelector(`[data-item-id="${NEW_COMPLETE_ITEM_ID}"]`);
    expect(row).not.toBeNull();
    const unansweredDot = row?.querySelector(
      '.classic-preview__dot:not(.classic-preview__dot--filled)',
    );
    expect(unansweredDot?.getAttribute('title')).toContain('Não respondido');
    expect(fixture.componentInstance['answers']()[NEW_COMPLETE_ITEM_ID]).toBeUndefined();
  });

  // Cenário: link da edição Simplificada (versionType 4).
  // Objetivo: carregar a projeção, mostrar Não, Talvez, Sim e um só "Não respondido" (pulada e sem resposta juntas).
  it('should load the Simplified projection and show skipped answers as not answered', () => {
    // Arrange
    const [skipped, liked] = SIMPLIFIED_SCHEMA.groups.flatMap((group) => group.items);
    const total = SIMPLIFIED_SCHEMA.groups.reduce((sum, group) => sum + group.items.length, 0);
    loadMock.mockReturnValue(of(SIMPLIFIED_SCHEMA));
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      loadLocaleBundle('pt-BR').mergedUi as never,
      true,
    );
    TestBed.inject(TranslateService).use('pt-BR');
    fixture.detectChanges();

    // Act
    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Simplified,
        language: 'pt-BR',
        answersJson: JSON.stringify({
          formatVersion: 3,
          answers: {
            [skipped.questionUid]: { primaryScale: 0, secondaryScale: 0 },
            [liked.questionUid]: { primaryScale: 4, secondaryScale: 4 },
          },
        }),
        updatedAt: '2026-12-27T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-testid="shared-filters-step-toggle"]')!
      .click();
    fixture.detectChanges();

    // Assert
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(loadMock.mock.calls[0][0]?.versionType).toBe(ChecklistVersionType.Simplified);
    expect(activateMock).not.toHaveBeenCalled();
    expect(fixture.componentInstance['schema']()?.versionType).toBe(
      ChecklistVersionType.Simplified,
    );
    expect(fixture.componentInstance['schema']()?.scales).toHaveLength(4);

    const chipLabels = Array.from(
      hostEl.querySelectorAll<HTMLElement>('.shared-filters__chip-label'),
    ).map((element) => element.textContent?.trim());
    expect(chipLabels).toEqual(['Não', 'Talvez', 'Sim', 'Não respondido']);
    expect(fixture.componentInstance['scaleCounts']().get('not_answered')).toBe(total - 1);
    fixture.componentInstance['selectedScaleIds'].set(new Set(['not_answered']));
    expect(fixture.componentInstance['filteredView']().shownCount).toBe(total - 1);
    expect(fixture.componentInstance['filteredView']().totalCount).toBe(total);
    fixture.componentInstance['selectedScaleIds'].set(new Set());
    fixture.detectChanges();
    expect(
      hostEl.querySelector('[data-testid="shared-filters-hard-limits-btn"]')?.textContent,
    ).toContain('Só "Não"');

    const legendLabels = Array.from(
      hostEl.querySelectorAll<HTMLElement>(
        '.shared-page__preview-scroll .classic-preview__legend-item',
      ),
    ).map((element) => element.textContent?.trim());
    expect(legendLabels).toEqual(['Não respondido', 'Não', 'Talvez', 'Sim']);
    const captureLegend = Array.from(
      hostEl.querySelectorAll<HTMLElement>('#pngCaptureContainer .classic-preview__legend-item'),
    ).map((element) => element.textContent?.trim());
    expect(captureLegend).toEqual(['Não respondido', 'Não', 'Talvez', 'Sim']);
  });

  // Cenário: exportação em PDF, CSV e XLSX pelo link da Simplificada com pergunta pulada.
  // Objetivo: os exportadores recebem escalas sem o nível 0 e a linha "Não respondido".
  it('should send Simplified results without the skip level to PDF, CSV and XLSX', async () => {
    // Arrange
    const [skipped] = SIMPLIFIED_SCHEMA.groups.flatMap((group) => group.items);
    loadMock.mockReturnValue(of(SIMPLIFIED_SCHEMA));
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      loadLocaleBundle('pt-BR').mergedUi as never,
      true,
    );
    TestBed.inject(TranslateService).use('pt-BR');
    fixture.detectChanges();
    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Simplified,
        language: 'pt-BR',
        answersJson: JSON.stringify({
          formatVersion: 3,
          answers: { [skipped.questionUid]: { primaryScale: 0, secondaryScale: 0 } },
        }),
        updatedAt: '2026-12-27T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();
    const pdfSpy = jest
      .spyOn(TestBed.inject(PdfExportService), 'exportPdf')
      .mockResolvedValue({ format: 'pdf', filename: 'shared.pdf', success: true });
    const csvSpy = jest
      .spyOn(TestBed.inject(CsvExportService), 'exportCsvInBackground')
      .mockResolvedValue({ format: 'csv', filename: 'shared.csv', success: true });
    const xlsxSpy = jest
      .spyOn(TestBed.inject(XlsxExportService), 'exportXlsx')
      .mockResolvedValue({ format: 'xlsx', filename: 'shared.xlsx', success: true });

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
      expect(schema?.scales.map((scale) => scale.id)).not.toContain(
        ChecklistScaleLevelType.NotApplicable,
      );
      expect(rows.find((row) => row.itemId === skipped.id)).toEqual(
        expect.objectContaining({
          primaryValueLabel: 'Não respondido',
          secondaryValueLabel: 'Não respondido',
        }),
      );
    }
  });

  // Cenário: link sem `versionType` (resposta antiga) e link explícito da Mínima.
  // Objetivo: ambos seguem o catálogo da Mínima, sem ativação, com o rótulo da Mínima.
  it.each([
    ['without versionType', undefined],
    ['with the Minimal versionType (0)', ChecklistVersionType.Minimal],
  ])('should keep the Minimal catalog for a link %s', (_label, versionType) => {
    // Arrange
    fixture.detectChanges();

    // Act
    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        ...(versionType === undefined ? {} : { versionType }),
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();

    // Assert
    const instance = fixture.componentInstance;
    expect(loadMock.mock.calls[0][0]?.versionType).toBeUndefined();
    expect(activateMock).not.toHaveBeenCalled();
    expect(instance['schema']()).toBe(MOCK_SCHEMA);
    expect(Object.keys(instance['answers']())).toEqual(['item_rope']);
  });

  // Cenário: link publicado em pt-BR e aberto por quem usa en-US.
  // Objetivo: as perguntas seguem a ordem alfabética do idioma de quem visita.
  it.each<[string, readonly string[]]>([
    ['pt-BR', ['item_rope', EDITION_COMPLETE_ONLY_ITEM_ID]],
    ['en-US', [EDITION_COMPLETE_ONLY_ITEM_ID, 'item_rope']],
  ])('should order the questions by the visitor language %s', (lang, expected) => {
    // Arrange
    const translate = TestBed.inject(TranslateService);
    const labels = (rope: string, other: string) => ({
      items: { item_rope: { label: rope }, [EDITION_COMPLETE_ONLY_ITEM_ID]: { label: other } },
    });
    translate.setTranslation('pt-BR', labels('Alfa', 'Beta'));
    translate.setTranslation('en-US', labels('Zulu', 'Alpha'));
    TestBed.inject(I18nService).setLanguage(lang as SupportedLanguage);
    fixture.detectChanges();

    // Act
    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '2.0',
        versionType: ChecklistVersionType.Complete,
        language: 'pt-BR',
        answersJson: '{}',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();

    // Assert
    const rendered = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-item-id]'),
    ).map((element) => element.dataset['itemId']);
    expect(rendered.filter((id) => expected.includes(id ?? '')).slice(0, 2)).toEqual(expected);
  });

  it('should show not found for invalid token without calling API', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [SharedChecklistPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: '' },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: () => 'not-a-guid' },
              queryParamMap: { get: () => null },
            },
          },
        },
        {
          provide: ChecklistCatalogService,
          useValue: { load: () => of(MOCK_SCHEMA) },
        },
      ],
    }).compileComponents();

    const invalidFixture = TestBed.createComponent(SharedChecklistPageComponent);
    invalidFixture.detectChanges();
    expect(invalidFixture.componentInstance['status']()).toBe('not_found');
  });

  it('should render profile interests section after checklist when profile is present without showing include toggle', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne(
      '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
    );
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'Luna',
        profile: {
          displayName: 'Luna',
          painTolerance: 'medium',
          relationshipTypes: [{ kind: 'monogamy', customText: null }],
          locations: [{ kind: 'private', customText: null }],
          interestCategories: [{ kind: 'bondage', customText: null }],
          capturedAtUtc: '2026-12-05T12:00:00.000Z',
        },
      },
    });
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const profilePreview = hostEl.querySelector('[data-testid="profile-interests-preview"]');
    expect(profilePreview).not.toBeNull();
    // Papéis e experiências não aparecem no link público.
    expect(profilePreview?.textContent).not.toContain('top');
    expect(profilePreview?.textContent).not.toContain('Luna');
    expect(hostEl.querySelector('[data-testid="share-include-profile-toggle"]')).toBeNull();
    expect(fixture.componentInstance['previewTexts']()?.profileSection?.fields.length).toBe(4);
    expect(hostEl.querySelector('[data-testid="preview-expires-at"]')).toBeNull();
  });

  it('should render expiration date and countdown only in visible HTML preview when expiresAtUtc is present', () => {
    const futureIso = new Date(Date.now() + (2 * 24 + 5) * 3_600_000 + 60_000).toISOString();
    fixture.detectChanges();

    const req = httpMock.expectOne(
      '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
    );
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'Luna',
        expiresAtUtc: futureIso,
      },
    });
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const htmlExpires = hostEl.querySelector(
      '.shared-page__preview-scroll [data-testid="preview-expires-at"]',
    );
    const pngExpires = hostEl.querySelector(
      '#pngCaptureContainer [data-testid="preview-expires-at"]',
    );

    expect(htmlExpires).not.toBeNull();
    expect(pngExpires).toBeNull();
    expect(fixture.componentInstance['expiresAtDisplay']()).toBeTruthy();
  });

  // Cenário: Metas de privacidade (`noindex, nofollow` e `no-referrer`) aplicadas ao entrar e restauradas ao sair.
  // Objetivo: Garantir que a rota pública não seja indexada nem vaze referer, restaurando metas anteriores no destroy sem alterar a URL.
  it('should apply noindex and no-referrer meta tags on init and restore previous tags on destroy without modifying URL', () => {
    const replaceStateSpy = jest.spyOn(window.history, 'replaceState');

    fixture.detectChanges();

    const req = httpMock.expectOne(
      '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
    );
    req.flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'user.kink',
      },
    });
    fixture.detectChanges();

    expect(meta.getTag('name="robots"')?.getAttribute('content')).toBe('noindex, nofollow');
    expect(meta.getTag('name="referrer"')?.getAttribute('content')).toBe('no-referrer');
    expect(replaceStateSpy).not.toHaveBeenCalled();

    fixture.destroy();

    expect(meta.getTag('name="robots"')?.getAttribute('content')).toBe('index, follow');
    expect(meta.getTag('name="referrer"')?.getAttribute('content')).toBe(
      'strict-origin-when-cross-origin',
    );
  });

  // Cenário: FE-T04 — Link com allowPartnerExport=true ou ausente.
  // Objetivo: Etapa de exportação e cópia fora da tela permanecem presentes e eventos ficam livres.
  it.each([true, undefined])(
    'should keep export step and offscreen host when allowPartnerExport is %s',
    (allowPartnerExport) => {
      // Arrange
      fixture.detectChanges();
      const req = httpMock.expectOne(
        '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
      );
      req.flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          schemaVersion: '1.0.0',
          language: 'pt-BR',
          answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
          completedAtUtc: '2026-11-28T12:00:00.000Z',
          updatedAt: '2026-11-28T12:00:00.000Z',
          owner: 'Luna',
          ...(allowPartnerExport !== undefined ? { allowPartnerExport } : {}),
        },
      });
      fixture.detectChanges();

      // Assert
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.querySelector('[data-testid="shared-export-step-toggle"]')).not.toBeNull();
      expect(hostEl.querySelector('.shared-page__offscreen-host')).not.toBeNull();
      expect(hostEl.querySelector('[data-testid="shared-export-blocked-notice"]')).toBeNull();
      expect(hostEl.querySelector('[data-testid="shared-print-blocked-notice"]')).toBeNull();

      const preview = hostEl.querySelector('.shared-page__preview-scroll') as HTMLElement;
      const copyEvent = new Event('copy', { bubbles: true, cancelable: true });
      preview.dispatchEvent(copyEvent);
      expect(copyEvent.defaultPrevented).toBe(false);

      const printKey = new KeyboardEvent('keydown', {
        key: 'p',
        ctrlKey: true,
        cancelable: true,
      });
      document.dispatchEvent(printKey);
      expect(printKey.defaultPrevented).toBe(false);
    },
  );

  // Cenário: FE-T05, FE-T06, FE-T07, FE-T08, FE-T10 e FE-T13 — Link com allowPartnerExport=false.
  // Objetivo: Ocultar exportação e cópia fora da tela, mostrar avisos, bloquear métodos, atalhos e eventos, e limpar listener ao destruir.
  it('should hide export, show notices, block methods, shortcuts and events when allowPartnerExport is false', async () => {
    // Arrange
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      loadLocaleBundle('pt-BR').mergedUi as never,
      true,
    );
    TestBed.inject(TranslateService).use('pt-BR');
    const printSpy = jest.spyOn(window, 'print').mockImplementation(() => undefined);
    const exported = { success: true } as never;
    const exportSpies = [
      jest.spyOn(TestBed.inject(BackgroundTaskWorkerService), 'runTrackedTask'),
      jest.spyOn(TestBed.inject(PngExportService), 'exportElementAsPng'),
      jest.spyOn(TestBed.inject(PngExportService), 'exportElementAsJpeg'),
      jest.spyOn(TestBed.inject(PdfExportService), 'exportPdf'),
      jest.spyOn(TestBed.inject(CsvExportService), 'exportCsvInBackground'),
      jest.spyOn(TestBed.inject(XlsxExportService), 'exportXlsx'),
    ].map((spy) => (spy as jest.SpyInstance).mockResolvedValue(exported));
    fixture.detectChanges();

    httpMock.expectOne('/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        schemaVersion: '1.0.0',
        language: 'pt-BR',
        answersJson: '{"item_rope":{"primaryScale":"enjoy"}}',
        completedAtUtc: '2026-11-28T12:00:00.000Z',
        updatedAt: '2026-11-28T12:00:00.000Z',
        owner: 'Luna',
        allowPartnerExport: false,
      },
    });
    fixture.detectChanges();

    // Assert — DOM (FE-T05, FE-T13)
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('[data-testid="shared-export-step-toggle"]')).toBeNull();
    expect(hostEl.querySelector('.shared-page__offscreen-host')).toBeNull();
    expect(hostEl.querySelector('[data-testid="shared-export-blocked-notice"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="shared-print-blocked-notice"]')).not.toBeNull();
    expect(hostEl.querySelector('.shared-page__step-badge')).toBeNull();
    expect(hostEl.querySelector('.shared-page__step-title')?.textContent?.trim()).toBe(
      'Escolha o estilo de leitura',
    );
    expect(hostEl.querySelector('.shared-page__subtitle')?.textContent).not.toContain('exportar');

    // Assert — métodos protegidos (FE-T06)
    await fixture.componentInstance['onExportPng']();
    await fixture.componentInstance['onExportPdf']();
    fixture.componentInstance['onPrint']();
    await fixture.componentInstance['onExportCsv']();
    await fixture.componentInstance['onExportXlsx']();
    expect(printSpy).not.toHaveBeenCalled();
    exportSpies.forEach((spy) => expect(spy).not.toHaveBeenCalled());

    // Assert — eventos na pré-visualização (FE-T08)
    const preview = hostEl.querySelector('.shared-page__preview-scroll') as HTMLElement;
    expect(preview.classList.contains('shared-page__preview-scroll--protected')).toBe(true);
    for (const eventName of ['copy', 'contextmenu', 'dragstart']) {
      const event = new Event(eventName, { bubbles: true, cancelable: true });
      preview.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }

    // Assert — atalho Ctrl+P e Cmd+P (FE-T07)
    const ctrlP = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, cancelable: true });
    document.dispatchEvent(ctrlP);
    expect(ctrlP.defaultPrevented).toBe(true);
    const metaP = new KeyboardEvent('keydown', { key: 'P', metaKey: true, cancelable: true });
    document.dispatchEvent(metaP);
    expect(metaP.defaultPrevented).toBe(true);
    // Ctrl+Shift+P abre a impressão do sistema no Chrome.
    const ctrlShiftP = new KeyboardEvent('keydown', {
      key: 'P',
      ctrlKey: true,
      shiftKey: true,
      cancelable: true,
    });
    document.dispatchEvent(ctrlShiftP);
    expect(ctrlShiftP.defaultPrevented).toBe(true);

    // Assert — sair da página libera o atalho (FE-T10)
    fixture.destroy();
    const afterDestroyCtrlP = new KeyboardEvent('keydown', {
      key: 'p',
      ctrlKey: true,
      cancelable: true,
    });
    document.dispatchEvent(afterDestroyCtrlP);
    expect(afterDestroyCtrlP.defaultPrevented).toBe(false);
  });

  // Cenário: exportação na página compartilhada com entrega pendente no iOS.
  // Objetivo: só avisar sucesso quando o arquivo for entregue; cancelar não gera aviso.
  it.each([
    ['delivered', 1, 0],
    ['cancelled', 0, 0],
    ['failed', 0, 1],
    ['unsupported', 0, 1],
  ] as const)(
    'should notify a pending delivery reported as %s',
    async (status, successCalls, errorCalls) => {
      // Arrange
      const feedback = TestBed.inject(UiFeedbackHostService);
      const successSpy = jest.spyOn(feedback, 'success').mockImplementation(() => undefined);
      const errorSpy = jest.spyOn(feedback, 'error').mockImplementation(() => undefined);
      const delivery = Promise.resolve(status);

      // Act
      fixture.componentInstance['notifyExportResult']({
        format: 'pdf',
        filename: 'a.pdf',
        success: true,
        delivery,
      });
      await delivery;

      // Assert
      expect(successSpy).toHaveBeenCalledTimes(successCalls);
      expect(errorSpy).toHaveBeenCalledTimes(errorCalls);
    },
  );

  // Cenário: filtros de escala e busca na página compartilhada.
  // Objetivo: filtrar a prévia e a superfície de impressão sem alterar PNG, PDF, CSV, XLSX, schema, answers, URL, localStorage ou telemetria.
  describe('filters and filtered print', () => {
    const FILTER_SCHEMA = buildSchema({
      scales: [
        {
          id: ChecklistScaleLevelType.HardLimit,
          value: ChecklistScaleLevelType.HardLimit,
          order: 1,
          color: '#D32F2F',
          contrastColor: '#FFFFFF',
          icon: 'fa-solid fa-ban',
        },
        {
          id: ChecklistScaleLevelType.SoftLimit,
          value: ChecklistScaleLevelType.SoftLimit,
          order: 2,
          color: '#F57C00',
          contrastColor: '#111827',
          icon: 'fa-solid fa-triangle-exclamation',
        },
        {
          id: ChecklistScaleLevelType.Enjoy,
          value: ChecklistScaleLevelType.Enjoy,
          order: 3,
          color: '#388E3C',
          contrastColor: '#FFFFFF',
          icon: 'fa-solid fa-circle-check',
        },
        {
          id: ChecklistScaleLevelType.Favorite,
          value: ChecklistScaleLevelType.Favorite,
          order: 4,
          color: '#7B1FA2',
          contrastColor: '#FFFFFF',
          icon: 'fa-solid fa-heart',
        },
      ],
      groups: [
        buildGroup({
          id: 'group_bondage',
          defaultDualRole: true,
          rolePairId: ChecklistRolePairType.GivingReceiving,
          items: [
            { id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix },
            { id: 'item_cuffs', type: ChecklistQuestionType.ScaleMatrix },
          ],
        }),
        buildGroup({
          id: 'group_sensory',
          items: [{ id: 'item_blindfold', type: ChecklistQuestionType.ScaleMatrix }],
        }),
      ],
    });

    const typeSearch = (value: string) => {
      const input = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="shared-filters-search-input"]',
      ) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };

    const captureFilteredPrintText = () => {
      const printedTexts: string[] = [];
      const printSpy = jest.spyOn(window, 'print').mockImplementation(() => {
        printedTexts.push(
          (fixture.nativeElement as HTMLElement).querySelector('#printFilteredContainer')
            ?.textContent ?? '',
        );
      });
      return { printSpy, printedTexts };
    };

    const loadSharedWithFilters = (allowPartnerExport = true, profile: object | null = null) => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('pt-BR', loadLocaleBundle('pt-BR').mergedUi as never, true);
      translate.use('pt-BR');
      loadMock.mockReturnValue(of(FILTER_SCHEMA));

      fixture.detectChanges();
      const req = httpMock.expectOne(
        '/api/v1/shared-checklists/11111111-1111-4111-8111-111111111111',
      );
      req.flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          schemaVersion: '3.1',
          language: 'pt-BR',
          answersJson: JSON.stringify({
            item_rope: {
              primaryScale: ChecklistScaleLevelType.Enjoy,
              secondaryScale: ChecklistScaleLevelType.HardLimit,
            },
            item_cuffs: {
              primaryScale: ChecklistScaleLevelType.SoftLimit,
            },
            item_blindfold: {
              primaryScale: ChecklistScaleLevelType.Favorite,
            },
          }),
          completedAtUtc: '2026-12-26T12:00:00.000Z',
          updatedAt: '2026-12-26T12:00:00.000Z',
          owner: 'Luna',
          allowPartnerExport,
          profile,
        },
      });
      fixture.detectChanges();
    };

    const host = () => fixture.nativeElement as HTMLElement;

    const clickElement = (selector: string) => {
      (host().querySelector(selector) as HTMLButtonElement).click();
      fixture.detectChanges();
    };

    const expandFiltersStep = () => clickElement('[data-testid="shared-filters-step-toggle"]');

    const clickChip = (id: ChecklistScaleLevelType) => clickElement(`[data-scale-id="${id}"]`);

    const clickHardLimitsShortcut = () =>
      clickElement('[data-testid="shared-filters-hard-limits-btn"]');

    const searchAndWait = (value: string) => {
      jest.useFakeTimers();
      typeSearch(value);
      jest.advanceTimersByTime(200);
      jest.useRealTimers();
      fixture.detectChanges();
    };

    const previewText = () =>
      host().querySelector('.shared-page__preview-scroll')?.textContent ?? '';

    const isPressed = (id: ChecklistScaleLevelType) =>
      host().querySelector(`[data-scale-id="${id}"]`)?.getAttribute('aria-pressed');

    // Cenário: etapa 3 (filtros) no carregamento inicial.
    // Objetivo: iniciar recolhida por padrão com badge 3, e preservar filtros/badge ao recolher.
    it('should start the filters step collapsed and preserve active filters when toggled', () => {
      // Arrange
      loadSharedWithFilters();
      const toggle = host().querySelector(
        '[data-testid="shared-filters-step-toggle"]',
      ) as HTMLButtonElement;
      const badge = toggle.querySelector('.shared-page__step-badge') as HTMLElement;

      // Assert — recolhida por padrão
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.querySelector('.shared-page__step-title')?.textContent?.trim()).toBe(
        '3. Filtrar práticas',
      );
      expect(badge.textContent?.trim()).toBe('3');
      expect(badge.classList.contains('shared-page__step-badge--done')).toBe(false);
      expect(host().querySelector('app-shared-checklist-filters')).toBeNull();

      // Act — expande e aplica filtro
      expandFiltersStep();
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(host().querySelector('app-shared-checklist-filters')).not.toBeNull();
      clickHardLimitsShortcut();

      // Act — recolhe com filtro ativo
      expandFiltersStep();

      // Assert — painel oculto, filtro e badge ativo preservados
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(host().querySelector('app-shared-checklist-filters')).toBeNull();
      expect(badge.classList.contains('shared-page__step-badge--done')).toBe(true);
      expect(previewText()).toContain('item_rope');
      expect(previewText()).not.toContain('item_cuffs');
    });

    // Cenário: filtro ativo pelo atalho de limites rígidos.
    // Objetivo: prévia e contêiner de impressão filtrados, com faixa de contexto e dados originais intactos.
    it('should filter the visible preview and render the filtered print container', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      const originalSchema = fixture.componentInstance['schema']();
      const originalAnswers = fixture.componentInstance['answers']();
      expect(host().querySelector('#printFilteredContainer')).toBeNull();

      // Act
      clickHardLimitsShortcut();

      // Assert
      expect(
        host().querySelector('.shared-page')?.classList.contains('shared-page--filtered-print'),
      ).toBe(true);
      expect(previewText()).toContain('item_rope');
      expect(previewText()).not.toContain('item_cuffs');
      expect(host().querySelector('#printFilteredContainer')).not.toBeNull();
      const bannerText =
        host().querySelector('[data-testid="shared-print-filter-banner"]')?.textContent ?? '';
      expect(bannerText).toContain('Visualização filtrada');
      expect(bannerText).toContain('Limite Rígido (Não)');
      expect(bannerText).toContain('Exibindo 1 de 3 itens');
      expect(fixture.componentInstance['schema']()).toBe(originalSchema);
      expect(fixture.componentInstance['answers']()).toBe(originalAnswers);
    });

    // Cenário: botão de impressão da barra de exportação com e sem filtro.
    // Objetivo: o rótulo indica que a impressão será filtrada.
    it('should label the print button as filtered print while a filter is active', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      clickElement('[data-testid="shared-export-step-toggle"]');
      const printLabel = () =>
        host().querySelector('[data-action="print"]')?.getAttribute('aria-label');
      expect(printLabel()).not.toBe('Imprimir filtrado');

      // Act
      clickHardLimitsShortcut();

      // Assert
      expect(printLabel()).toBe('Imprimir filtrado');
    });

    // Cenário: "Baixar em imagem" no link compartilhado, nos dois estilos.
    // Objetivo: a Moderna baixa .jpg em 2 colunas e a Clássica .png, sem opções na tela.
    it.each([
      ['modern', 'exportElementAsJpeg', 'jpg'],
      ['classic', 'exportElementAsPng', 'png'],
    ] as const)('should download the %s image as %s', async (layout, method, extension) => {
      // Arrange
      loadSharedWithFilters();
      fixture.componentInstance['selectedLayout'].set(layout);
      expandFiltersStep();
      clickElement('[data-testid="shared-export-step-toggle"]');
      const imageSpy = jest
        .spyOn(TestBed.inject(PngExportService), method)
        .mockResolvedValue({ format: 'png', filename: 'shared', success: true });
      const taskSpy = jest
        .spyOn(TestBed.inject(BackgroundTaskWorkerService), 'runTrackedTask')
        .mockImplementation(async ({ run }) => (await run(() => undefined)) as never);

      // Act
      await fixture.componentInstance['onExportPng']();

      // Assert
      expect(imageSpy).toHaveBeenCalledTimes(1);
      expect(taskSpy.mock.calls[0][0].fileName).toMatch(new RegExp(`\\.${extension}$`));
      expect(
        host().querySelector(
          'app-export-options-panel, [data-preset], select, input[type="radio"], input[type="range"]',
        ),
      ).toBeNull();
      if (layout === 'modern') {
        host()
          .querySelectorAll('app-full-grid-preview')
          .forEach((preview) =>
            expect(preview.querySelectorAll('.full-grid-preview__column')).toHaveLength(2),
          );
        expect(
          host().querySelector('#pngCaptureContainer.shared-page__capture-surface--modern'),
        ).not.toBeNull();
      }
    });

    // Cenário: exportação em PNG com filtro ativo.
    // Objetivo: a captura continua com o checklist completo.
    it('should export the complete checklist as PNG while filtered', async () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      clickHardLimitsShortcut();
      const pngSpy = jest
        .spyOn(TestBed.inject(PngExportService), 'exportElementAsPng')
        .mockResolvedValue({ format: 'png', filename: 'shared.png', success: true });
      jest
        .spyOn(TestBed.inject(BackgroundTaskWorkerService), 'runTrackedTask')
        .mockImplementation(async ({ run }) => (await run(() => undefined)) as never);

      // Act
      await fixture.componentInstance['onExportPng']();

      // Assert
      const pngContainer = host().querySelector('#pngCaptureContainer') as HTMLElement;
      expect(pngSpy).toHaveBeenCalledWith(pngContainer, expect.any(String));
      expect(pngContainer.textContent).toContain('item_cuffs');
    });

    // Cenário: exportações em PDF, CSV e XLSX com filtro ativo.
    // Objetivo: os serviços recebem o schema completo.
    it('should send the complete schema to PDF, CSV and XLSX exports while filtered', async () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      clickHardLimitsShortcut();
      const originalSchema = fixture.componentInstance['schema']();
      const pdfSpy = jest
        .spyOn(TestBed.inject(PdfExportService), 'exportPdf')
        .mockResolvedValue({ format: 'pdf', filename: 'shared.pdf', success: true });
      const csvSpy = jest
        .spyOn(TestBed.inject(CsvExportService), 'exportCsvInBackground')
        .mockResolvedValue({ format: 'csv', filename: 'shared.csv', success: true });
      const xlsxSpy = jest
        .spyOn(TestBed.inject(XlsxExportService), 'exportXlsx')
        .mockResolvedValue({ format: 'xlsx', filename: 'shared.xlsx', success: true });

      // Act
      await fixture.componentInstance['onExportPdf']();
      await fixture.componentInstance['onExportCsv']();
      await fixture.componentInstance['onExportXlsx']();

      // Assert
      expect(pdfSpy.mock.calls[0][0]).toBe(originalSchema);
      expect(pdfSpy.mock.calls[0][1]).toHaveLength(3);
      expect(csvSpy.mock.calls[0][0]).toHaveLength(3);
      expect(csvSpy.mock.calls[0][2]?.schema).toBe(originalSchema);
      expect(xlsxSpy.mock.calls[0][0]).toBe(originalSchema);
      expect(xlsxSpy.mock.calls[0][1]).toHaveLength(3);
    });

    // Cenário: filtrar por busca e escala e exportar.
    // Objetivo: nada é persistido, a URL não muda e a telemetria não leva termo nem escalas.
    it('should keep filters private with no persistence, URL change or filter telemetry', async () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      const trackSpy = jest
        .spyOn(TestBed.inject(TelemetryService), 'trackEvent')
        .mockImplementation(() => undefined);
      const setItemSpy = jest.spyOn(Storage.prototype, 'setItem');
      jest
        .spyOn(TestBed.inject(PdfExportService), 'exportPdf')
        .mockResolvedValue({ format: 'pdf', filename: 'shared.pdf', success: true });
      const initialHref = window.location.href;

      // Act
      searchAndWait('rope');
      clickHardLimitsShortcut();
      await fixture.componentInstance['onExportPdf']();

      // Assert
      expect(window.location.href).toBe(initialHref);
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(trackSpy.mock.calls).toEqual([
        [
          'export_completed',
          { format: 'pdf', layout: 'classic', status: 'success', source: 'shared_page' },
        ],
      ]);
    });

    // Cenário: marcar dois chips de escala e desmarcar um deles.
    // Objetivo: a prévia mostra a união das escalas marcadas.
    it('should show the union of selected chips and narrow it when one is unselected', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();

      // Act
      clickChip(ChecklistScaleLevelType.HardLimit);
      clickChip(ChecklistScaleLevelType.SoftLimit);

      // Assert
      expect(previewText()).toContain('item_rope');
      expect(previewText()).toContain('item_cuffs');
      expect(previewText()).not.toContain('item_blindfold');

      // Act
      clickChip(ChecklistScaleLevelType.SoftLimit);

      // Assert
      expect(isPressed(ChecklistScaleLevelType.SoftLimit)).toBe('false');
      expect(previewText()).toContain('item_rope');
      expect(previewText()).not.toContain('item_cuffs');
    });

    // Cenário: acionar o atalho de limites rígidos duas vezes.
    // Objetivo: o segundo clique desfaz o filtro.
    it('should toggle the hard limits shortcut off on the second click', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();

      // Act
      clickHardLimitsShortcut();

      // Assert
      expect(isPressed(ChecklistScaleLevelType.HardLimit)).toBe('true');
      expect(previewText()).not.toContain('item_cuffs');

      // Act
      clickHardLimitsShortcut();

      // Assert
      expect(isPressed(ChecklistScaleLevelType.HardLimit)).toBe('false');
      expect(previewText()).toContain('item_cuffs');
      expect(previewText()).toContain('item_blindfold');
    });

    // Cenário: limpar a busca com uma escala marcada.
    // Objetivo: a escala continua aplicada.
    it('should keep the selected scales when the search is cleared', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      clickChip(ChecklistScaleLevelType.HardLimit);
      searchAndWait('cuffs');
      expect(previewText()).toBe('');

      // Act
      clickElement('[data-testid="shared-filters-clear-search"]');

      // Assert
      expect(isPressed(ChecklistScaleLevelType.HardLimit)).toBe('true');
      expect(previewText()).toContain('item_rope');
      expect(previewText()).not.toContain('item_cuffs');
    });

    // Cenário: limpar todos os filtros pelo painel.
    // Objetivo: prévia completa e foco no título do painel.
    it('should reset scales and search from the panel and focus the panel title', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      clickChip(ChecklistScaleLevelType.HardLimit);
      searchAndWait('rope');

      // Act
      clickElement('[data-testid="shared-filters-clear-all"]');

      // Assert
      expect(isPressed(ChecklistScaleLevelType.HardLimit)).toBe('false');
      expect(previewText()).toContain('item_cuffs');
      expect(
        (host().querySelector('[data-testid="shared-filters-search-input"]') as HTMLInputElement)
          .value,
      ).toBe('');
      expect(document.activeElement).toBe(host().querySelector('.shared-filters__title'));
    });

    // Cenário: limpar os filtros pelo botão do estado vazio.
    // Objetivo: prévia completa e foco no título do painel, já que o botão deixa de existir.
    it('should reset filters from the empty state and focus the panel title', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      clickChip(ChecklistScaleLevelType.HardLimit);
      searchAndWait('cuffs');

      // Act
      clickElement('[data-testid="shared-filters-empty-clear"]');

      // Assert
      expect(host().querySelector('[data-testid="shared-filters-empty"]')).toBeNull();
      expect(isPressed(ChecklistScaleLevelType.HardLimit)).toBe('false');
      expect(previewText()).toContain('item_cuffs');
      expect(document.activeElement).toBe(host().querySelector('.shared-filters__title'));
    });

    it('should block window.print and show warning when filtered result is empty', () => {
      // Arrange
      loadSharedWithFilters(true);
      const feedback = TestBed.inject(UiFeedbackHostService);
      const warningSpy = jest.spyOn(feedback, 'warning').mockImplementation(() => undefined);
      const printSpy = jest.spyOn(window, 'print').mockImplementation(() => undefined);

      // Act — busca sem correspondência
      jest.useFakeTimers();
      fixture.componentInstance['onSearchInputChange']('termo-inexistente-xyz');
      jest.advanceTimersByTime(200);
      jest.useRealTimers();
      fixture.detectChanges();

      // Assert — estado vazio exibido e impressão bloqueada
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.querySelector('[data-testid="shared-filters-empty"]')).not.toBeNull();
      fixture.componentInstance['onPrint']();
      expect(printSpy).not.toHaveBeenCalled();
      expect(warningSpy).toHaveBeenCalledTimes(1);
    });

    // Cenário: limpar os filtros pelo botão do estado vazio com a etapa 3 recolhida.
    // Objetivo: prévia completa e foco no botão de expandir a etapa de filtros.
    it('should focus the filters step toggle when clearing from the empty state while collapsed', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      clickChip(ChecklistScaleLevelType.HardLimit);
      searchAndWait('cuffs');
      expandFiltersStep();
      expect(host().querySelector('app-shared-checklist-filters')).toBeNull();

      // Act
      clickElement('[data-testid="shared-filters-empty-clear"]');

      // Assert
      expect(host().querySelector('[data-testid="shared-filters-empty"]')).toBeNull();
      expect(previewText()).toContain('item_cuffs');
      expect(document.activeElement).toBe(
        host().querySelector('[data-testid="shared-filters-step-toggle"]'),
      );
    });

    it('should allow on-screen filtering when allowPartnerExport is false without rendering print container', () => {
      // Arrange
      loadSharedWithFilters(false);
      const hostEl = fixture.nativeElement as HTMLElement;
      const printSpy = jest.spyOn(window, 'print').mockImplementation(() => undefined);
      const toggle = hostEl.querySelector(
        '[data-testid="shared-filters-step-toggle"]',
      ) as HTMLButtonElement;

      // Assert — recolhida, sem badge numérico e sem numeração no título
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.querySelector('.shared-page__step-badge')).toBeNull();
      expect(toggle.querySelector('.shared-page__step-title')?.textContent?.trim()).toBe(
        'Filtrar práticas',
      );
      expect(hostEl.querySelector('app-shared-checklist-filters')).toBeNull();

      // Act
      expandFiltersStep();
      fixture.componentInstance['onToggleOnlyHardLimits']();
      fixture.detectChanges();

      // Assert
      expect(hostEl.querySelector('app-shared-checklist-filters')).not.toBeNull();
      expect(fixture.componentInstance['visibleSchema']()?.groups).toHaveLength(1);
      expect(previewText()).toContain('item_rope');
      expect(previewText()).not.toContain('item_cuffs');
      expect(hostEl.querySelector('#pngCaptureContainer')).toBeNull();
      expect(hostEl.querySelector('#printFilteredContainer')).toBeNull();

      fixture.componentInstance['onPrint']();
      expect(printSpy).not.toHaveBeenCalled();
    });

    // Cenário: impressão pelo botão logo após digitar, antes do fim do debounce.
    // Objetivo: o contêiner impresso já reflete a busca.
    it('should apply the pending search to the DOM before printing from the button', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      const { printSpy, printedTexts } = captureFilteredPrintText();
      typeSearch('cuffs');

      // Act
      fixture.componentInstance['onPrint']();

      // Assert
      expect(printSpy).toHaveBeenCalledTimes(1);
      expect(printedTexts[0]).toContain('item_cuffs');
      expect(printedTexts[0]).not.toContain('item_rope');
    });

    // Cenário: impressão pelo navegador (Ctrl+P) com a busca ainda no debounce.
    // Objetivo: o evento beforeprint renderiza o contêiner filtrado de forma síncrona.
    it('should apply the pending search to the DOM on beforeprint', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      const hostEl = fixture.nativeElement as HTMLElement;
      typeSearch('cuffs');

      // Act
      window.dispatchEvent(new Event('beforeprint'));

      // Assert
      const printText = hostEl.querySelector('#printFilteredContainer')?.textContent ?? '';
      expect(printText).toContain('item_cuffs');
      expect(printText).not.toContain('item_rope');
    });

    // Cenário: busca pendente que não encontra nenhuma prática.
    // Objetivo: avisar o visitante sem abrir a impressão.
    it('should not print when the pending search has no result', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      const feedback = TestBed.inject(UiFeedbackHostService);
      const warningSpy = jest.spyOn(feedback, 'warning').mockImplementation(() => undefined);
      const printSpy = jest.spyOn(window, 'print').mockImplementation(() => undefined);
      typeSearch('termo-inexistente-xyz');

      // Act
      fixture.componentInstance['onPrint']();

      // Assert
      expect(printSpy).not.toHaveBeenCalled();
      expect(warningSpy).toHaveBeenCalledTimes(1);
    });

    // Cenário: chip de itens sem resposta.
    // Objetivo: reaproveitar o rótulo da pré-visualização.
    it('should label the not answered chip with the preview text', () => {
      // Arrange
      loadSharedWithFilters();
      expandFiltersStep();
      const hostEl = fixture.nativeElement as HTMLElement;

      // Act
      const label = hostEl
        .querySelector('[data-scale-id="not_answered"] .shared-filters__chip-label')
        ?.textContent?.trim();

      // Assert
      expect(label).toBe('Não respondido');
      expect(label).toBe(fixture.componentInstance['previewTexts']()?.notAnsweredLabel);
    });

    // Cenário: link com perfil e filtro ativo.
    // Objetivo: ocultar o perfil na tela sem removê-lo da captura em PNG.
    it('should hide the profile section on screen while filtered and keep it in the PNG capture', () => {
      // Arrange
      loadSharedWithFilters(true, {
        displayName: 'Luna',
        painTolerance: 'medium',
        relationshipTypes: [{ kind: 'monogamy', customText: null }],
        locations: [{ kind: 'private', customText: null }],
        interestCategories: [{ kind: 'bondage', customText: null }],
        capturedAtUtc: '2026-12-05T12:00:00.000Z',
      });
      const hostEl = fixture.nativeElement as HTMLElement;
      const screenSelector =
        '.shared-page__preview-scroll [data-testid="profile-interests-preview"]';
      expect(hostEl.querySelector(screenSelector)).not.toBeNull();

      // Act
      fixture.componentInstance['onToggleOnlyHardLimits']();
      fixture.detectChanges();

      // Assert
      expect(hostEl.querySelector(screenSelector)).toBeNull();
      expect(
        hostEl.querySelector('#pngCaptureContainer [data-testid="profile-interests-preview"]'),
      ).not.toBeNull();
    });
  });
});
