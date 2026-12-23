import golden from './checklist-uid-golden.json';
import rawSchema from '../../../../assets/schemas/checklist-v1.json';
import rawCompleteSchema from '../../../../assets/schemas/checklist-v1-complete.json';

interface CatalogEntry {
  readonly id: string;
  readonly uid: string;
}

interface RawOption {
  readonly id: string;
  readonly optionUid: string;
}

interface RawItem {
  readonly id: string;
  readonly questionUid: string;
  readonly options?: readonly RawOption[];
}

interface RawGroup {
  readonly id: string;
  readonly groupUid: string;
  readonly items: readonly RawItem[];
}

function collectCatalogEntries(schema: unknown): CatalogEntry[] {
  const entries: CatalogEntry[] = [];
  for (const group of (schema as { groups: readonly RawGroup[] }).groups) {
    entries.push({ id: group.id, uid: group.groupUid });
    for (const item of group.items) {
      entries.push({ id: item.id, uid: item.questionUid });
      for (const option of item.options ?? []) {
        entries.push({ id: option.id, uid: option.optionUid });
      }
    }
  }
  return entries;
}

/** Quantidades congeladas: 91 UIDs na Mínima e 260 na Completa (que contém a Mínima). */
const MINIMAL_UID_COUNT = 91;
const COMPLETE_UID_COUNT = 260;

describe('Checklist UID golden', () => {
  const goldenMap = golden as Readonly<Record<string, string>>;
  const minimalEntries = collectCatalogEntries(rawSchema);
  const completeEntries = collectCatalogEntries(rawCompleteSchema);

  // Cenário: Catálogo da Completa confrontado com o golden congelado (id legado -> uid).
  // Objetivo: o golden é a união dos arquivos; a Completa o cobre inteiro e não pode ter UID fora dele.
  it('should keep every complete catalog id mapped to the frozen uid and register no extra entries', () => {
    const catalogMap = Object.fromEntries(completeEntries.map((entry) => [entry.id, entry.uid]));

    expect(completeEntries).toHaveLength(COMPLETE_UID_COUNT);
    expect(Object.keys(goldenMap)).toHaveLength(COMPLETE_UID_COUNT);
    expect(catalogMap).toEqual(goldenMap);
  });

  // Cenário: Catálogo da Mínima confrontado com o golden.
  // Objetivo: a Mínima não muda: cada id seu mantém o UID congelado e nada novo aparece nela.
  it('should keep the minimal catalog as a frozen subset of the golden', () => {
    expect(minimalEntries).toHaveLength(MINIMAL_UID_COUNT);
    for (const entry of minimalEntries) {
      expect(goldenMap[entry.id]).toBe(entry.uid);
    }
  });

  // Cenário: ids comuns à Mínima e à Completa.
  // Objetivo: o UID é o mesmo nos dois arquivos, o que preserva as respostas ao subir de Mínima para Completa.
  it('should share the same uid for every id present in both catalogs', () => {
    const completeById = new Map(completeEntries.map((entry) => [entry.id, entry.uid]));

    for (const entry of minimalEntries) {
      expect(completeById.get(entry.id)).toBe(entry.uid);
    }
  });

  // Cenário: Golden e catálogos com todos os UIDs.
  // Objetivo: Garantir que não há UID repetido entre grupos, perguntas e opções, em nenhum dos arquivos.
  it('should not repeat any uid in the golden or in the catalogs', () => {
    for (const uids of [
      Object.values(goldenMap),
      minimalEntries.map((entry) => entry.uid),
      completeEntries.map((entry) => entry.uid),
    ]) {
      expect(new Set(uids).size).toBe(uids.length);
    }
  });
});
