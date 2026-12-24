import { TEST_OPT_OUT_LABELS } from '../../../core/testing/opt-out-labels.fixtures';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Content } from 'pdfmake/interfaces';
import {
  ChecklistSchema,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ScaleOption,
} from '../../../core/models';
import {
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  scaleLevelToLegacyKey,
} from '../../../core/models/enums';
import { buildGroup } from '../../../core/testing/checklist-schema.fixtures';
import { buildClassicPdfDocumentDefinition } from '../../../core/workers/pdf-classic-layout.builder';
import { FullGridPreviewComponent } from '../../../shared/components/full-grid-preview/full-grid-preview.component';
import { ChecklistFlattenService } from './checklist-flatten.service';

/** As 6 escalas, na ordem do enum, cada uma com cor e rótulo próprios (o 0 é `NotApplicable`). */
const SCALES: readonly ScaleOption[] = [
  { level: ChecklistScaleLevelType.NotApplicable, color: '#546E7A', label: 'Não se aplica' },
  { level: ChecklistScaleLevelType.HardLimit, color: '#D32F2F', label: 'Limite Rígido' },
  { level: ChecklistScaleLevelType.SoftLimit, color: '#F57C00', label: 'Limite Flexível' },
  { level: ChecklistScaleLevelType.Curious, color: '#FBC02D', label: 'Curioso' },
  { level: ChecklistScaleLevelType.Enjoy, color: '#388E3C', label: 'Gosto' },
  { level: ChecklistScaleLevelType.Favorite, color: '#7B1FA2', label: 'Favorito' },
].map((entry, index) => ({
  id: entry.level,
  value: entry.level,
  order: index + 1,
  color: entry.color,
  contrastColor: '#FFFFFF',
  icon: 'fa-solid fa-circle',
}));

const LABEL_BY_LEVEL: Readonly<Record<number, string>> = {
  [ChecklistScaleLevelType.NotApplicable]: 'Não se aplica',
  [ChecklistScaleLevelType.HardLimit]: 'Limite Rígido',
  [ChecklistScaleLevelType.SoftLimit]: 'Limite Flexível',
  [ChecklistScaleLevelType.Curious]: 'Curioso',
  [ChecklistScaleLevelType.Enjoy]: 'Gosto',
  [ChecklistScaleLevelType.Favorite]: 'Favorito',
};

const SCHEMA: ChecklistSchema = {
  schemaVersion: '3.0',
  scales: SCALES,
  groups: [
    buildGroup({
      id: 'group_scales',
      order: 1,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [
        { id: 'item_a', type: ChecklistQuestionType.ScaleMatrix },
        { id: 'item_b', type: ChecklistQuestionType.ScaleMatrix },
        { id: 'item_c', type: ChecklistQuestionType.ScaleMatrix },
      ],
    }),
  ],
};

const TEXTS: ResolvedPreviewTexts = {
  title: 'Checklist',
  schemaVersionLabel: 'Versão',
  generatedAtLabel: 'Gerado em',
  generatedAtValue: '2026-12-14 10:00',
  notAnsweredLabel: 'Não respondido',
  otherLabel: 'Outro',
  optOutLabels: TEST_OPT_OUT_LABELS,
  scales: Object.fromEntries(
    SCALES.map((scale) => [scaleLevelToLegacyKey(scale.id), LABEL_BY_LEVEL[scale.id]]),
  ),
  roles: { giving_receiving: { primary: 'Dar', secondary: 'Receber' } },
  groups: { group_scales: { title: 'Escalas' } },
  items: { item_a: { label: 'A' }, item_b: { label: 'B' }, item_c: { label: 'C' } },
  options: {},
};

/** Cada escala aparece exatamente uma vez: item_a (0 e 1), item_b (2 e 3), item_c (4 e 5). */
const ANSWERS: Readonly<Record<string, ItemResponseValue>> = {
  item_a: {
    primaryScale: ChecklistScaleLevelType.NotApplicable,
    secondaryScale: ChecklistScaleLevelType.HardLimit,
  },
  item_b: {
    primaryScale: ChecklistScaleLevelType.SoftLimit,
    secondaryScale: ChecklistScaleLevelType.Curious,
  },
  item_c: {
    primaryScale: ChecklistScaleLevelType.Enjoy,
    secondaryScale: ChecklistScaleLevelType.Favorite,
  },
};

describe('Classic export (PDF and PNG) for the 6 scales', () => {
  // Cenário: uma resposta para cada uma das 6 escalas, incluindo NotApplicable (0), achatadas pelo serviço de exportação.
  // Objetivo: cada linha sai com o rótulo e a cor da sua escala; o 0 não é tratado como "não respondido".
  it('should flatten every scale, including 0, with its own label and color', () => {
    TestBed.configureTestingModule({});
    const rows = TestBed.inject(ChecklistFlattenService).flatten(SCHEMA, ANSWERS, TEXTS);

    const pairs = rows.flatMap((row) => [
      [row.primaryValueLabel, row.primaryColor],
      [row.secondaryValueLabel, row.secondaryColor],
    ]);
    expect(pairs).toEqual(SCALES.map((scale) => [LABEL_BY_LEVEL[scale.id], scale.color]));
    expect(pairs.some(([label]) => label === TEXTS.notAnsweredLabel)).toBe(false);
  });

  // Cenário: as mesmas linhas achatadas no PDF Classic.
  // Objetivo: o PDF contém rótulo e cor de cada uma das 6 escalas (legenda e marcadores), incluindo o 0.
  it.each(SCALES.map((scale) => [scaleLevelToLegacyKey(scale.id), scale] as const))(
    'should render the %s scale in the classic PDF with its label and color',
    (_key, scale) => {
      TestBed.configureTestingModule({});
      const rows = TestBed.inject(ChecklistFlattenService).flatten(SCHEMA, ANSWERS, TEXTS);

      const doc = buildClassicPdfDocumentDefinition(SCHEMA, rows, TEXTS);
      const serialized = JSON.stringify(doc.content as Content[]);

      expect(serialized).toContain(LABEL_BY_LEVEL[scale.id]);
      expect(serialized).toContain(scale.color);
    },
  );

  describe('PNG (classic preview)', () => {
    let fixture: ComponentFixture<FullGridPreviewComponent>;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [FullGridPreviewComponent],
      }).compileComponents();
      fixture = TestBed.createComponent(FullGridPreviewComponent);
      fixture.componentRef.setInput('schema', SCHEMA);
      fixture.componentRef.setInput('answers', ANSWERS);
      fixture.componentRef.setInput('texts', TEXTS);
      fixture.componentRef.setInput('layout', 'classic');
      await fixture.whenStable();
    });

    // Cenário: preview classic (base da exportação PNG) com as 6 escalas respondidas, incluindo 0.
    // Objetivo: a legenda lista as 6 escalas com cor e rótulo, e cada bolinha preenchida usa a cor da sua escala.
    it('should show every scale, including 0, in the legend and in the filled dots with the same colors', () => {
      const hostEl = fixture.nativeElement as HTMLElement;

      const legendItems = Array.from(
        hostEl.querySelectorAll<HTMLElement>('.classic-preview__legend-item'),
      ).slice(1);
      expect(legendItems.map((item) => item.textContent?.trim())).toEqual(
        SCALES.map((scale) => LABEL_BY_LEVEL[scale.id]),
      );
      const legendColors = legendItems.map(
        (item) =>
          item.querySelector<HTMLElement>('.classic-preview__legend-dot')?.style.backgroundColor,
      );
      expect(legendColors).toEqual(SCALES.map((scale) => toRgb(scale.color)));

      const filledDots = Array.from(
        hostEl.querySelectorAll<HTMLElement>('.classic-preview__dot--filled'),
      );
      expect(filledDots.map((dot) => dot.style.backgroundColor)).toEqual(
        SCALES.map((scale) => toRgb(scale.color)),
      );
      expect(
        hostEl.querySelectorAll('.classic-preview__dot:not(.classic-preview__dot--filled)'),
      ).toHaveLength(0);
    });
  });
});

/** Converte `#RRGGBB` na forma `rgb(r, g, b)` que o DOM devolve em `style.backgroundColor`. */
function toRgb(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
}
