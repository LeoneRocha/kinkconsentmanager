import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { ChecklistSchema, ItemResponseValue, ResolvedPreviewTexts } from '../../../core/models';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../../../core/models/enums';
import rawMinimal from '../../../../assets/schemas/checklist-v1.json';
import { loadCompleteSchema } from '../../../core/testing/complete-catalog.fixtures';
import { loadLocaleBundle } from '../../../core/testing/i18n-bundles.fixtures';
import { I18nService } from '../../../core/services';
import { normalizeChecklistCatalog } from '../../../core/services/checklist-catalog.service';
import {
  resolveResultsAnswers,
  resolveResultsSchema,
  resolveUnansweredLegendLabel,
} from '../../../core/utils/results-view.helper';
import { projectSimplifiedCatalog } from '../../../core/utils/simplified-catalog.helper';
import { buildCsvContentFromRows } from '../../../core/workers/csv-export.processor';
import { buildPdfDocumentDefinition } from '../../../core/workers/pdf-document.builder';
import { buildStyledXlsxWorkbook } from '../../../core/workers/xlsx-export.processor';
import { FullGridPreviewComponent } from '../../../shared/components/full-grid-preview';
import { ChecklistFlattenService } from './checklist-flatten.service';

const SIMPLIFIED_LABELS = ['Não', 'Talvez', 'Sim', 'Não respondido'] as const;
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
    expect(haystack).not.toContain('Não se aplica');
  }

  // Cenário: exportação da Simplificada em CSV, XLSX e PDF, nos dois layouts.
  // Objetivo: os arquivos usam Não / Talvez / Sim / Não respondido, sem "Não se aplica" nem os rótulos de seis níveis.
  it.each(LAYOUTS)('should export Simplified labels in CSV, XLSX and PDF (%s)', (layout) => {
    // Arrange
    const results = resolveResultsSchema(schema);
    const rows = flatten.flatten(results, resolveResultsAnswers(schema, answers), texts);
    const labels = {
      itemHeader: 'Item',
      valueHeader: 'Value',
      legendTitle: 'Legend',
      layoutLabel: 'Layout',
    };
    const decoder = new TextDecoder('utf-8');

    // Act
    const csv = buildCsvContentFromRows(rows, { schema: results, texts, layout, labels });
    const xlsx = decoder.decode(
      buildStyledXlsxWorkbook({ schema: results, rows, texts, layout, labels }),
    );
    const pdf = JSON.stringify(buildPdfDocumentDefinition(results, rows, texts, layout));

    // Assert
    expect(schema.versionType).toBe(ChecklistVersionType.Simplified);
    expect(results.scales).toHaveLength(3);
    expectSimplifiedLabels(csv);
    expectSimplifiedLabels(xlsx);
    expectSimplifiedLabels(pdf);
  });

  // Cenário: prévia clássica e moderna da Simplificada, usadas na imagem e na impressão.
  // Objetivo: a legenda tem um só "Não respondido", de marcador vazio, ao lado de Não / Talvez / Sim.
  it.each(LAYOUTS)(
    'should render Simplified labels in the %s preview used by image and print',
    async (layout) => {
      // Arrange
      const fixture: ComponentFixture<FullGridPreviewComponent> =
        TestBed.createComponent(FullGridPreviewComponent);
      fixture.componentRef.setInput('schema', resolveResultsSchema(schema));
      fixture.componentRef.setInput('answers', resolveResultsAnswers(schema, answers));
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
        expect(hostEl.querySelectorAll('.classic-preview__legend-dot')).toHaveLength(4);
        expect(hostEl.querySelectorAll('.classic-preview__legend-dot--empty')).toHaveLength(1);
      } else {
        expect(hostEl.querySelectorAll('.legend-bar__item')).toHaveLength(4);
        expect(hostEl.querySelectorAll('.legend-bar__chip--empty')).toHaveLength(1);
      }
    },
  );

  // Cenário: Simplificada com um papel pulado e outro respondido.
  // Objetivo: só o papel pulado vira "Não respondido"; a resposta gravada não muda.
  it('should show not answered only on the skipped role and keep the stored answer', () => {
    // Arrange
    const [item] = schema.groups.flatMap((group) => group.items);
    const stored: Record<string, ItemResponseValue> = {
      [item.id]: {
        primaryScale: ChecklistScaleLevelType.NotApplicable,
        secondaryScale: ChecklistScaleLevelType.Enjoy,
      },
    };

    // Act
    const rows = flatten.flatten(
      resolveResultsSchema(schema),
      resolveResultsAnswers(schema, stored),
      texts,
    );
    const row = rows.find((candidate) => candidate.itemId === item.id);

    // Assert
    expect(row?.primaryValueLabel).toBe('Não respondido');
    expect(row?.primaryColor).toBeUndefined();
    expect(row?.secondaryValueLabel).toBe('Sim');
    expect(stored[item.id].primaryScale).toBe(ChecklistScaleLevelType.NotApplicable);
  });

  // Cenário: Completa e Mínima.
  // Objetivo: nada muda; "Não se aplica" continua distinto de sem resposta.
  it.each([
    ['Complete', loadCompleteSchema],
    ['Minimal', () => normalizeChecklistCatalog(rawMinimal)],
  ])('should keep the %s results untouched', (_name, load) => {
    // Arrange
    const edition = load();

    // Act
    const resultsSchema = resolveResultsSchema(edition);
    const resultsAnswers = resolveResultsAnswers(edition, answers);

    // Assert
    expect(resultsSchema).toBe(edition);
    expect(resultsAnswers).toBe(answers);
    expect(resolveUnansweredLegendLabel(resultsSchema.scales, texts)).toBeNull();
  });
});
