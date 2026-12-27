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
import {
  ChecklistQuestionType,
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
});
