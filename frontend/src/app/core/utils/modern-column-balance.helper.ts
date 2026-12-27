/**
 * Distribuição das categorias da Visualização Moderna nas duas colunas (prévia, imagem, impressão e PDF).
 * As alturas são estimadas por texto: a prévia (px) e o PDF (pt) têm medidas próprias.
 */

/** Linha balanceável: rótulo da pergunta e textos das células de resposta (duas quando há dois papéis). */
export interface BalanceableModernRow {
  readonly itemLabel: string;
  readonly valueLabels: readonly string[];
}

/** Categoria balanceável. */
export interface BalanceableModernGroup<TRow extends BalanceableModernRow> {
  readonly groupId: string;
  readonly description?: string;
  readonly rows: readonly TRow[];
}

/** Trecho de uma categoria dentro de uma coluna (inteira, começo ou continuação). */
export interface ModernColumnGroupSlice<TRow extends BalanceableModernRow, TGroup> {
  readonly group: TGroup;
  readonly rows: readonly TRow[];
  readonly continuation: boolean;
  readonly sliceKey: string;
}

/** As duas colunas, na ordem de leitura. */
export type ModernColumns<TRow extends BalanceableModernRow, TGroup> = readonly [
  readonly ModernColumnGroupSlice<TRow, TGroup>[],
  readonly ModernColumnGroupSlice<TRow, TGroup>[],
];

/** Medidas usadas na estimativa de altura de um destino de renderização. */
export interface ModernColumnMetrics {
  /** Altura de uma linha com uma única linha de texto. */
  readonly rowHeight: number;
  /** Altura de cada linha de texto adicional. */
  readonly lineHeight: number;
  /** Caracteres por linha no rótulo da pergunta. */
  readonly labelChars: number;
  /** Caracteres por linha na célula de cada papel. */
  readonly dualValueChars: number;
  /** Caracteres por linha na célula única (resposta que ocupa as duas colunas de papel). */
  readonly wideValueChars: number;
  /** Cabeçalho, bordas e espaçamento de uma categoria. */
  readonly headerHeight: number;
  /** Linha com os nomes dos papéis. */
  readonly roleHeaderHeight: number;
  readonly descriptionChars: number;
  readonly descriptionLineHeight: number;
}

/** Prévia e imagem: colunas de cerca de 768 px (superfície de captura de 1600 px). */
export const SCREEN_COLUMN_METRICS: ModernColumnMetrics = {
  rowHeight: 45,
  lineHeight: 17,
  labelChars: 50,
  dualValueChars: 26,
  wideValueChars: 60,
  headerHeight: 67,
  roleHeaderHeight: 36,
  descriptionChars: 108,
  descriptionLineHeight: 22,
};

/** PDF A4 retrato: colunas de cerca de 270 pt com fonte de 8 pt. */
export const PDF_COLUMN_METRICS: ModernColumnMetrics = {
  rowHeight: 16,
  lineHeight: 9.4,
  labelChars: 26,
  dualValueChars: 16,
  wideValueChars: 34,
  headerHeight: 23,
  roleHeaderHeight: 15.5,
  descriptionChars: 70,
  descriptionLineHeight: 8.2,
};

/** Mínimo de linhas em cada parte de uma categoria dividida. */
const MIN_ROWS_PER_PART = 2;
/** Diferença relativa entre as colunas até a qual não vale a pena dividir uma categoria. */
const UNSPLIT_TOLERANCE = 0.02;

function countLines(text: string, charsPerLine: number): number {
  return Math.max(1, Math.ceil(text.length / charsPerLine));
}

function estimateRowHeight(row: BalanceableModernRow, metrics: ModernColumnMetrics): number {
  const valueChars = row.valueLabels.length > 1 ? metrics.dualValueChars : metrics.wideValueChars;
  const lines = Math.max(
    countLines(row.itemLabel, metrics.labelChars),
    ...row.valueLabels.map((label) => countLines(label, valueChars)),
  );
  return metrics.rowHeight + (lines - 1) * metrics.lineHeight;
}

/** Altura do cabeçalho de uma categoria; a continuação não repete a descrição. */
function estimateHeaderHeight<TRow extends BalanceableModernRow>(
  group: BalanceableModernGroup<TRow>,
  continuation: boolean,
  metrics: ModernColumnMetrics,
): number {
  const hasRoleColumns = group.rows.some((row) => row.valueLabels.length > 1);
  const description =
    continuation || !group.description
      ? 0
      : countLines(group.description, metrics.descriptionChars) * metrics.descriptionLineHeight;
  return metrics.headerHeight + (hasRoleColumns ? metrics.roleHeaderHeight : 0) + description;
}

/** Altura estimada de um trecho já posicionado em uma coluna. */
export function estimateModernSliceHeight<
  TRow extends BalanceableModernRow,
  TGroup extends BalanceableModernGroup<TRow>,
>(slice: ModernColumnGroupSlice<TRow, TGroup>, metrics: ModernColumnMetrics): number {
  return slice.rows.reduce(
    (sum, row) => sum + estimateRowHeight(row, metrics),
    estimateHeaderHeight(slice.group, slice.continuation, metrics),
  );
}

/** Onde a segunda coluna começa: categoria e, se ela for dividida, a linha (0 = categoria inteira). */
interface ColumnCut {
  readonly groupIndex: number;
  readonly rowIndex: number;
  /** Diferença entre as colunas, relativa à mais alta. */
  readonly difference: number;
}

function relativeDifference(left: number, right: number): number {
  return Math.abs(left - right) / Math.max(left, right);
}

/** Melhor corte dentro de uma categoria; `before` e `after` são as alturas fora dela. */
function findBestSplit<TRow extends BalanceableModernRow>(
  group: BalanceableModernGroup<TRow>,
  groupIndex: number,
  before: number,
  after: number,
  metrics: ModernColumnMetrics,
): ColumnCut | null {
  const rowHeights = group.rows.map((row) => estimateRowHeight(row, metrics));
  let left = before + estimateHeaderHeight(group, false, metrics);
  let right =
    after +
    estimateHeaderHeight(group, true, metrics) +
    rowHeights.reduce((sum, height) => sum + height, 0);
  let best: ColumnCut | null = null;

  for (let rowIndex = 1; rowIndex <= group.rows.length - MIN_ROWS_PER_PART; rowIndex++) {
    left += rowHeights[rowIndex - 1];
    right -= rowHeights[rowIndex - 1];
    const difference = relativeDifference(left, right);
    if (rowIndex >= MIN_ROWS_PER_PART && (best === null || difference < best.difference)) {
      best = { groupIndex, rowIndex, difference };
    }
  }
  return best;
}

function findColumnCut<TRow extends BalanceableModernRow>(
  groups: readonly BalanceableModernGroup<TRow>[],
  metrics: ModernColumnMetrics,
): ColumnCut {
  const heights = groups.map((group) =>
    group.rows.reduce(
      (sum, row) => sum + estimateRowHeight(row, metrics),
      estimateHeaderHeight(group, false, metrics),
    ),
  );
  const total = heights.reduce((sum, height) => sum + height, 0);

  let whole: ColumnCut = { groupIndex: groups.length, rowIndex: 0, difference: 1 };
  let split: ColumnCut | null = null;
  let before = 0;

  groups.forEach((group, groupIndex) => {
    const difference = relativeDifference(before, total - before);
    if (difference < whole.difference) {
      whole = { groupIndex, rowIndex: 0, difference };
    }
    const after = total - before - heights[groupIndex];
    const candidate = findBestSplit(group, groupIndex, before, after, metrics);
    if (candidate && (split === null || candidate.difference < split.difference)) {
      split = candidate;
    }
    before += heights[groupIndex];
  });

  const best = split as ColumnCut | null;
  return best && whole.difference > UNSPLIT_TOLERANCE && best.difference < whole.difference
    ? best
    : whole;
}

/**
 * Divide as categorias em duas colunas preservando a ordem. A categoria que cai na fronteira pode ser
 * dividida entre linhas, com pelo menos duas em cada parte.
 */
export function balanceModernGroupsIntoColumns<
  TRow extends BalanceableModernRow,
  TGroup extends BalanceableModernGroup<TRow>,
>(groups: readonly TGroup[], metrics: ModernColumnMetrics): ModernColumns<TRow, TGroup> {
  const toSlice = (
    group: TGroup,
    rows: readonly TRow[] = group.rows as readonly TRow[],
    continuation = false,
  ): ModernColumnGroupSlice<TRow, TGroup> => ({
    group,
    rows,
    continuation,
    sliceKey: continuation ? `${group.groupId}__continued` : group.groupId,
  });

  const cut = findColumnCut<TRow>(groups, metrics);
  const left = groups.slice(0, cut.groupIndex).map((group) => toSlice(group));
  const right = groups.slice(cut.groupIndex).map((group) => toSlice(group));
  if (cut.rowIndex > 0) {
    const boundary = groups[cut.groupIndex];
    const rows = boundary.rows as readonly TRow[];
    left.push(toSlice(boundary, rows.slice(0, cut.rowIndex)));
    right[0] = toSlice(boundary, rows.slice(cut.rowIndex), true);
  }
  return [left, right];
}
