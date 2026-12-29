import { ResolvedPreviewTexts } from '../models';
import { ChecklistVersionType } from '../models/enums';
import { buildGroup, buildSchema } from '../testing/checklist-schema.fixtures';
import {
  ChecklistOrderingContext,
  orderGroupsForTexts,
  resolveQuestionSortMode,
  sortItemsForLanguage,
  sortSchemaItemsForLanguage,
} from './question-order.helpers';

const item = (id: string, order: number) => ({ id, order, languageStringKey: id });
const ids = (items: readonly { readonly id: string }[]): string[] => items.map((entry) => entry.id);

function context(
  itemLabels: Readonly<Record<string, string>>,
  locale = 'pt-BR',
): ChecklistOrderingContext {
  return { locale, itemLabels };
}

describe('question order helpers', () => {
  // Cenário: cada edição do enum e um schema sem edição.
  // Objetivo: Mínima (0), Completa e Simplificada (4) alfabéticas; as personalizadas numéricas.
  it.each<[ChecklistVersionType | undefined, string]>([
    [undefined, 'alphabetical'],
    [ChecklistVersionType.Minimal, 'alphabetical'],
    [ChecklistVersionType.Complete, 'alphabetical'],
    [ChecklistVersionType.Simplified, 'alphabetical'],
    [ChecklistVersionType.UserCustom, 'numeric'],
    [ChecklistVersionType.TemplateCustom, 'numeric'],
  ])('should resolve the sort mode of edition %s', (versionType, mode) => {
    expect(resolveQuestionSortMode({ versionType })).toBe(mode);
  });

  // Cenário: schema da Simplificada com rótulos fora da ordem do catálogo.
  // Objetivo: as perguntas seguem o rótulo do idioma, como nas outras edições base.
  it('should sort Simplified questions alphabetically like the other base editions', () => {
    // Arrange
    const schema = buildSchema({
      versionType: ChecklistVersionType.Simplified,
      groups: [buildGroup({ id: 'g', items: [{ id: 'one' }, { id: 'two' }] })],
    });

    // Act
    const sorted = sortSchemaItemsForLanguage(schema, context({ one: 'Beta', two: 'Alfa' }));

    // Assert
    expect(resolveQuestionSortMode(schema)).toBe('alphabetical');
    expect(ids(sorted.groups[0].items)).toEqual(['two', 'one']);
  });

  // Cenário: rótulos com acento, caixa e números.
  // Objetivo: ordem do idioma, ignorando acento e caixa, com números por valor.
  it('should sort by label with the locale collator', () => {
    // Arrange
    const items = [item('z', 1), item('ten', 2), item('two', 3), item('accent', 4), item('b', 5)];
    const labels = { z: 'Zebra', ten: 'nível 10', two: 'Nível 2', accent: 'Água', b: 'banana' };

    // Act
    const sorted = sortItemsForLanguage(items, 'alphabetical', context(labels));

    // Assert
    expect(ids(sorted)).toEqual(['accent', 'b', 'two', 'ten', 'z']);
    expect(ids(items)).toEqual(['z', 'ten', 'two', 'accent', 'b']);
  });

  // Cenário: perguntas sem rótulo ou com o rótulo igual à chave.
  // Objetivo: vão ao fim do grupo, pelo order.
  it('should move untranslated questions to the end by order', () => {
    const items = [item('missing', 2), item('key', 1), item('b', 3), item('a', 4)];

    const sorted = sortItemsForLanguage(
      items,
      'alphabetical',
      context({ key: 'key', b: 'Beta', a: 'Alfa' }),
    );

    expect(ids(sorted)).toEqual(['a', 'b', 'key', 'missing']);
  });

  // Cenário: nenhuma tradução, ou sem contexto.
  // Objetivo: fica a ordem numérica.
  it('should fall back to the numeric order without translations', () => {
    const items = [item('c', 3), item('a', 1), item('b', 2)];

    expect(ids(sortItemsForLanguage(items, 'alphabetical', context({})))).toEqual(['a', 'b', 'c']);
    expect(ids(sortItemsForLanguage(items, 'alphabetical', undefined))).toEqual(['a', 'b', 'c']);
  });

  // Cenário: rótulos iguais.
  // Objetivo: desempate pelo order e depois pela posição.
  it('should break ties by order and then position', () => {
    const items = [item('second', 2), item('first', 1), item('third', 2)];
    const labels = { second: 'Igual', first: 'igual', third: 'IGUAL' };

    const sorted = sortItemsForLanguage(items, 'alphabetical', context(labels));

    expect(ids(sorted)).toEqual(['first', 'second', 'third']);
  });

  // Cenário: modo numérico com rótulos em ordem inversa.
  // Objetivo: vale o order, não o rótulo.
  it('should ignore labels in numeric mode', () => {
    const items = [item('b', 2), item('a', 1)];

    const sorted = sortItemsForLanguage(items, 'numeric', context({ a: 'Zulu', b: 'Alfa' }));

    expect(ids(sorted)).toEqual(['a', 'b']);
  });

  // Cenário: catálogo congelado, já em ordem e fora de ordem.
  // Objetivo: mesma referência quando nada muda e nenhuma mutação.
  it('should keep references when unchanged and never mutate a frozen catalog', () => {
    // Arrange
    const schema = buildSchema({
      groups: [buildGroup({ id: 'g', items: [{ id: 'one' }, { id: 'two' }] })],
    });
    Object.freeze(schema.groups);
    Object.freeze(schema.groups[0].items);

    // Act
    const same = sortSchemaItemsForLanguage(schema, context({ one: 'Alfa', two: 'Beta' }));
    const reordered = sortSchemaItemsForLanguage(schema, context({ one: 'Beta', two: 'Alfa' }));

    // Assert
    expect(same).toBe(schema);
    expect(ids(reordered.groups[0].items)).toEqual(['two', 'one']);
    expect(ids(schema.groups[0].items)).toEqual(['one', 'two']);
  });

  // Cenário: textos resolvidos com e sem idioma.
  // Objetivo: prévia e exportações só ordenam alfabeticamente quando há idioma.
  it('should order groups for resolved texts only when they carry a locale', () => {
    const schema = buildSchema({
      groups: [buildGroup({ id: 'g', items: [{ id: 'one' }, { id: 'two' }] })],
    });
    const texts = {
      items: { one: { label: 'Beta' }, two: { label: 'Alfa' } },
    } as unknown as ResolvedPreviewTexts;

    expect(ids(orderGroupsForTexts(schema, texts)[0].items)).toEqual(['one', 'two']);
    expect(ids(orderGroupsForTexts(schema, { ...texts, locale: 'en-US' })[0].items)).toEqual([
      'two',
      'one',
    ]);
  });
});
