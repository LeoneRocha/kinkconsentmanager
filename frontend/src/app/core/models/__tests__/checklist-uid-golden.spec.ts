import golden from './checklist-uid-golden.json';
import rawSchema from '../../../../assets/schemas/checklist-v1.json';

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

function collectCatalogEntries(): CatalogEntry[] {
  const entries: CatalogEntry[] = [];
  for (const group of (rawSchema as unknown as { groups: readonly RawGroup[] }).groups) {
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

describe('Checklist UID golden', () => {
  const goldenMap = golden as Readonly<Record<string, string>>;
  const entries = collectCatalogEntries();

  // Cenário: Catálogo atual confrontado com o golden congelado (id legado -> uid).
  // Objetivo: Falhar se algum UID mudar, sumir ou aparecer sem registro no golden.
  it('should keep every id mapped to the frozen uid and register no extra entries', () => {
    const catalogMap = Object.fromEntries(entries.map((entry) => [entry.id, entry.uid]));

    expect(entries).toHaveLength(83);
    expect(Object.keys(goldenMap)).toHaveLength(83);
    expect(catalogMap).toEqual(goldenMap);
  });

  // Cenário: Golden e catálogo com todos os UIDs.
  // Objetivo: Garantir que não há UID repetido entre grupos, perguntas e opções.
  it('should not repeat any uid in the golden or in the catalog', () => {
    const goldenUids = Object.values(goldenMap);
    const catalogUids = entries.map((entry) => entry.uid);

    expect(new Set(goldenUids).size).toBe(goldenUids.length);
    expect(new Set(catalogUids).size).toBe(catalogUids.length);
  });
});
