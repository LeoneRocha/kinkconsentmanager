import rawMinimal from '../../../assets/schemas/checklist-v1.json';
import { ChecklistFlattenService } from '../../features/export/services/checklist-flatten.service';
import { ItemResponseValue } from '../models';
import { ChecklistSchema } from '../models/checklist-schema.model';
import { normalizeChecklistCatalog } from '../services/checklist-catalog.service';
import {
  buildCompleteAnswers,
  buildCompleteTexts,
  loadCompleteSchema,
} from '../testing/complete-catalog.fixtures';
import {
  BalanceableModernGroup,
  BalanceableModernRow,
  balanceModernGroupsIntoColumns,
  estimateModernSliceHeight,
  ModernColumnMetrics,
  ModernColumns,
  PDF_COLUMN_METRICS,
  SCREEN_COLUMN_METRICS,
} from './modern-column-balance.helper';

type Group = BalanceableModernGroup<BalanceableModernRow>;
type Columns = ModernColumns<BalanceableModernRow, Group>;

function makeGroup(groupId: string, count: number): Group {
  return {
    groupId,
    rows: Array.from({ length: count }, (_, index) => ({
      itemLabel: `${groupId} ${index + 1}`,
      valueLabels: ['Gosto'],
    })),
  };
}

function balance(groups: readonly Group[], metrics = SCREEN_COLUMN_METRICS): Columns {
  return balanceModernGroupsIntoColumns<BalanceableModernRow, Group>(groups, metrics);
}

/** Grupos do catálogo real com os textos exportados, na ordem do catálogo. */
function catalogGroups(
  schema: ChecklistSchema,
  answers: Readonly<Record<string, ItemResponseValue>>,
  lang: string,
): readonly Group[] {
  const texts = buildCompleteTexts(lang);
  const rows = new ChecklistFlattenService().flatten(schema, answers, texts);
  return schema.groups.map((group) => ({
    groupId: group.id,
    description: texts.groups[group.id]?.description,
    rows: rows
      .filter((row) => row.groupId === group.id)
      .map((row) => ({
        itemLabel: row.itemLabel,
        valueLabels: row.isDualRole
          ? [row.primaryValueLabel, row.secondaryValueLabel ?? texts.notAnsweredLabel]
          : [row.primaryValueLabel],
      })),
  }));
}

function relativeDifference(columns: Columns, metrics: ModernColumnMetrics): number {
  const [left, right] = columns.map((column) =>
    column.reduce((sum, slice) => sum + estimateModernSliceHeight(slice, metrics), 0),
  );
  return Math.abs(left - right) / Math.max(left, right);
}

function rowsInOrder(columns: Columns): readonly string[] {
  return columns.flat().flatMap((slice) => slice.rows.map((row) => row.itemLabel));
}

describe('modern-column-balance.helper', () => {
  // Cenário: categorias que já fecham duas colunas iguais.
  // Objetivo: não dividir nenhuma categoria.
  it('should keep categories whole when they already balance', () => {
    // Arrange
    const groups = [makeGroup('a', 5), makeGroup('b', 5)];

    // Act
    const [left, right] = balance(groups);

    // Assert
    expect(left.map((slice) => slice.sliceKey)).toEqual(['a']);
    expect(right.map((slice) => slice.sliceKey)).toEqual(['b']);
  });

  // Cenário: uma categoria pequena em relação ao total cai na fronteira das colunas.
  // Objetivo: dividi-la entre linhas, marcando a continuação e preservando ordem e itens.
  it('should split the category at the boundary and mark the continuation', () => {
    // Arrange
    const groups = [makeGroup('a', 4), makeGroup('b', 8), makeGroup('c', 4)];

    // Act
    const columns = balance(groups);

    // Assert
    const [left, right] = columns;
    expect(left.at(-1)?.group.groupId).toBe('b');
    expect(right[0].group.groupId).toBe('b');
    expect(left.at(-1)?.continuation).toBe(false);
    expect(right[0].continuation).toBe(true);
    expect(right[0].sliceKey).toBe('b__continued');
    expect(rowsInOrder(columns)).toEqual(
      groups.flatMap((group) => group.rows.map((row) => row.itemLabel)),
    );
  });

  // Cenário: categorias de tamanhos variados.
  // Objetivo: nenhuma parte de categoria dividida fica com menos de 2 linhas.
  it.each([[[1, 9]], [[9, 1]], [[3, 3, 3]], [[2, 4, 1]], [[12]], [[4, 2, 7, 8, 6, 7, 7, 6, 4]]])(
    'should never leave a part with fewer than 2 rows for sizes %j',
    (sizes) => {
      // Arrange
      const groups = sizes.map((size, index) => makeGroup(`g${index}`, size));

      // Act
      const columns = balance(groups);

      // Assert
      const parts = columns.flat().filter((slice) => slice.rows.length < slice.group.rows.length);
      expect(parts.every((slice) => slice.rows.length >= 2)).toBe(true);
      expect(rowsInOrder(columns)).toHaveLength(sizes.reduce((sum, size) => sum + size, 0));
    },
  );

  // Cenário: categoria única curta demais para dividir e lista vazia.
  it('should keep a short single category in the first column and accept no groups', () => {
    expect(balance([makeGroup('a', 3)])[0]).toHaveLength(1);
    expect(balance([])).toEqual([[], []]);
  });

  // Cenário: catálogos reais (Completa e Mínima), sem resposta e com tudo respondido, na prévia e no PDF.
  // Objetivo: diferença estimada de no máximo 5% na Completa e 7% na Mínima (poucas linhas por coluna),
  // com ordem e itens preservados.
  describe.each([
    ['Complete', loadCompleteSchema(), 0.05],
    ['Minimal', normalizeChecklistCatalog(rawMinimal), 0.07],
  ])('with the real %s catalog', (_edition, schema, maxDifference) => {
    it.each(['pt-BR', 'en-US', 'es-ES'])('should balance both columns in %s', (lang) => {
      for (const answers of [{}, buildCompleteAnswers(schema)]) {
        // Arrange
        const groups = catalogGroups(schema, answers, lang);

        for (const metrics of [SCREEN_COLUMN_METRICS, PDF_COLUMN_METRICS]) {
          // Act
          const columns = balance(groups, metrics);

          // Assert
          expect(relativeDifference(columns, metrics)).toBeLessThanOrEqual(maxDifference);
          expect(rowsInOrder(columns)).toEqual(
            groups.flatMap((group) => group.rows.map((row) => row.itemLabel)),
          );
        }
      }
    });
  });
});
