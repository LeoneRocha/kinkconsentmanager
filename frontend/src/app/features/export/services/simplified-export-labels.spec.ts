import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { ChecklistSchema, ItemResponseValue, ResolvedPreviewTexts } from '../../../core/models';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../../../core/models/enums';
import { loadCompleteSchema } from '../../../core/testing/complete-catalog.fixtures';
import { loadLocaleBundle } from '../../../core/testing/i18n-bundles.fixtures';
import { I18nService } from '../../../core/services';
import { projectSimplifiedCatalog } from '../../../core/utils/simplified-catalog.helper';
import { buildCsvContentFromRows } from '../../../core/workers/csv-export.processor';
import { buildPdfDocumentDefinition } from '../../../core/workers/pdf-document.builder';
import { buildStyledXlsxWorkbook } from '../../../core/workers/xlsx-export.processor';
import { FullGridPreviewComponent } from '../../../shared/components/full-grid-preview';
import { ChecklistFlattenService } from './checklist-flatten.service';

const SIMPLIFIED_LABELS = ['Não', 'Talvez', 'Sim', 'Não se aplica'] as const;
const SIX_LEVEL_ONLY_LABELS = [
  'Limite Rígido (Não)',
  'Limite Flexível (Ressalvas)',
  'Interesse / Curiosidade',
  'Gosto',
  'Favorito',
  'Não se aplica / Não responder',
] as const;
const LAYOUTS = ['modern', 'classic'] as const;

describe('Simplified edition export labels', () => {
  let schema: ChecklistSchema;
  let texts: ResolvedPreviewTexts;
  let flatten: ChecklistFlattenService;
  let answers: Record<string, ItemResponseValue>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [FullGridPreviewComponent],
      providers: [
        provideHttpClient(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'pt-BR' }),
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', loadLocaleBundle('pt-BR').mergedUi as never);
    translate.use('pt-BR');
    TestBed.inject(I18nService).setLanguage('pt-BR');

    schema = projectSimplifiedCatalog(loadCompleteSchema());
    texts = TestBed.inject(I18nService).buildResolvedPreviewTexts(schema, '27/12/2026');
    flatten = TestBed.inject(ChecklistFlattenService);

    const scaleItems = schema.groups.flatMap((group) => group.items).slice(0, 4);
    answers = {
      [scaleItems[0].id]: {
        primaryScale: ChecklistScaleLevelType.HardLimit,
        secondaryScale: ChecklistScaleLevelType.HardLimit,
      },
      [scaleItems[1].id]: {
        primaryScale: ChecklistScaleLevelType.Curious,
        secondaryScale: ChecklistScaleLevelType.Curious,
      },
      [scaleItems[2].id]: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Enjoy,
      },
      [scaleItems[3].id]: {
        primaryScale: ChecklistScaleLevelType.NotApplicable,
        secondaryScale: ChecklistScaleLevelType.NotApplicable,
      },
    };
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function expectSimplifiedLabels(haystack: string): void {
    for (const label of SIMPLIFIED_LABELS) {
      expect(haystack).toContain(label);
    }
    for (const label of SIX_LEVEL_ONLY_LABELS) {
      expect(haystack).not.toContain(label);
    }
  }

  // Cenário: exportação da Simplificada em CSV, XLSX e PDF, nos dois layouts.
  // Objetivo: os arquivos usam Não / Talvez / Sim / Não se aplica, sem os rótulos de seis níveis.
  it.each(LAYOUTS)('should export Simplified labels in CSV, XLSX and PDF (%s)', (layout) => {
    // Arrange
    const rows = flatten.flatten(schema, answers, texts);
    const labels = {
      itemHeader: 'Item',
      valueHeader: 'Value',
      legendTitle: 'Legend',
      layoutLabel: 'Layout',
    };
    const decoder = new TextDecoder('utf-8');

    // Act
    const csv = buildCsvContentFromRows(rows, { schema, texts, layout, labels });
    const xlsx = decoder.decode(buildStyledXlsxWorkbook({ schema, rows, texts, layout, labels }));
    const pdf = JSON.stringify(buildPdfDocumentDefinition(schema, rows, texts, layout));

    // Assert
    expect(schema.versionType).toBe(ChecklistVersionType.Simplified);
    expect(schema.scales).toHaveLength(4);
    expectSimplifiedLabels(csv);
    expectSimplifiedLabels(xlsx);
    expectSimplifiedLabels(pdf);
  });

  // Cenário: prévia clássica e moderna da Simplificada, usadas na imagem e na impressão.
  // Objetivo: a legenda mostra só os quatro rótulos da Simplificada; o layout clássico mantém os marcadores.
  it.each(LAYOUTS)(
    'should render Simplified labels in the %s preview used by image and print',
    async (layout) => {
      // Arrange
      const fixture: ComponentFixture<FullGridPreviewComponent> =
        TestBed.createComponent(FullGridPreviewComponent);
      fixture.componentRef.setInput('schema', schema);
      fixture.componentRef.setInput('answers', answers);
      fixture.componentRef.setInput('texts', texts);
      fixture.componentRef.setInput('layout', layout);
      fixture.componentRef.setInput('printMode', true);

      // Act
      await fixture.whenStable();
      fixture.detectChanges();

      // Assert
      const hostEl = fixture.nativeElement as HTMLElement;
      expectSimplifiedLabels(hostEl.textContent ?? '');
      if (layout === 'classic') {
        expect(hostEl.querySelectorAll('.classic-preview__legend-dot')).toHaveLength(5);
        expect(hostEl.querySelector('.classic-preview__legend-dot--empty')).not.toBeNull();
      }
    },
  );
});
