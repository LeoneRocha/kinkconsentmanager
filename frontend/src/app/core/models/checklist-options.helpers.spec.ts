import {
  ChecklistSchema,
  ChoiceOptionDefinition,
  ItemDefinition,
  ScaleOption,
} from './checklist-schema.model';
import {
  collectValidScaleValues,
  getScaleAnswerValue,
  normalizeChoiceOption,
  resolveChoiceOptionLabel,
  resolveItemScales,
  resolveOrderedChoiceOptions,
  resolveOrderedScales,
  resolveScaleLabel,
} from './checklist-options.helpers';
import { buildGroup, buildItem, buildOption } from '../testing/checklist-schema.fixtures';
import { ChecklistQuestionType, ChecklistRolePair, ChecklistScaleLevel } from './enums';

const BASE_SCALES: readonly ScaleOption[] = [
  {
    id: ChecklistScaleLevel.Enjoy,
    value: ChecklistScaleLevel.Enjoy,
    order: 2,
    label: 'Gosto',
    color: '#388E3C',
    contrastColor: '#FFFFFF',
    icon: 'fa-solid fa-check',
  },
  {
    id: ChecklistScaleLevel.HardLimit,
    value: ChecklistScaleLevel.HardLimit,
    order: 1,
    label: 'Não',
    color: '#D32F2F',
    contrastColor: '#FFFFFF',
    icon: 'fa-solid fa-ban',
  },
];

describe('Checklist Options Helpers', () => {
  // Cenário: Ordenação e normalização de opções estruturadas com UIDs.
  // Objetivo: Garantir que a ordem de entrada (já ordenada pelo catálogo) seja preservada, além da preservação de 'value', 'label', 'optionUid', 'questionUid' e 'languageStringKey'.
  it('should normalize structured choice options, preserve UIDs, keep input order, and resolve labels', () => {
    const unordered: readonly ChoiceOptionDefinition[] = [
      buildOption({ id: 'opt_a', value: 'val_a', order: 1, label: 'Inline A' }),
      buildOption({ id: 'opt_c', value: ' ', order: Number.NaN }),
      buildOption({ id: 'opt_b', value: 'val_b', order: 3, label: 'Inline B' }),
    ];

    const resolved = resolveOrderedChoiceOptions(unordered);
    expect(resolved.map((o) => [o.id, o.value, o.order])).toEqual([
      ['opt_a', 'val_a', 1],
      ['opt_c', 'opt_c', 2],
      ['opt_b', 'val_b', 3],
    ]);
    expect(resolved[0].optionUid).toBe(unordered[0].optionUid);
    expect(resolved[0].questionUid).toBe(unordered[0].questionUid);
    expect(resolved[0].languageStringKey).toBe('opt_a');

    expect(resolveChoiceOptionLabel(resolved[0], { opt_a: 'Translated A' })).toBe('Translated A');
    expect(resolveChoiceOptionLabel(resolved[0], {})).toBe('Inline A');
    expect(
      resolveChoiceOptionLabel(normalizeChoiceOption(buildOption({ id: 'opt_plain' }), 1), {}),
    ).toBe('opt_plain');
    expect(resolveOrderedChoiceOptions(undefined)).toEqual([]);
  });

  // Cenário: Escalas dinâmicas por item, por scaleSets[scaleRef] e padrão do schema.
  // Objetivo: Garantir ordem numérica crescente, resolução da chave legada do 'value' (inclusive o 0) e prioridade item > scaleRef > default.
  it('should resolve scales dynamically by priority (item > scaleRef > default) and sort by order', () => {
    const customItemScales: readonly ScaleOption[] = [
      {
        id: ChecklistScaleLevel.Favorite,
        value: ChecklistScaleLevel.Favorite,
        order: 2,
        label: 'Sim',
        color: '#388E3C',
        contrastColor: '#FFFFFF',
        icon: 'fa-solid fa-check',
      },
      {
        id: ChecklistScaleLevel.NotApplicable,
        value: ChecklistScaleLevel.NotApplicable,
        order: 1,
        label: 'Não',
        color: '#D32F2F',
        contrastColor: '#FFFFFF',
        icon: 'fa-solid fa-ban',
      },
    ];
    const scaleSetBinary: readonly ScaleOption[] = [
      {
        id: ChecklistScaleLevel.Curious,
        value: ChecklistScaleLevel.Curious,
        order: 1,
        label: 'Concordo',
        color: '#16A34A',
        contrastColor: '#FFFFFF',
        icon: 'fa-solid fa-check',
      },
    ];

    const itemWithOwnScales: ItemDefinition = buildItem({
      id: 'q1',
      type: ChecklistQuestionType.ScaleMatrix,
      scales: customItemScales,
    });
    const itemWithRef: ItemDefinition = buildItem({
      id: 'q2',
      type: ChecklistQuestionType.ScaleMatrix,
      scaleRef: 'binary',
    });
    const defaultItem: ItemDefinition = buildItem({
      id: 'q3',
      type: ChecklistQuestionType.ScaleMatrix,
    });

    expect(
      resolveItemScales(BASE_SCALES, itemWithOwnScales, { binary: scaleSetBinary }).map((s) =>
        getScaleAnswerValue(s),
      ),
    ).toEqual([ChecklistScaleLevel.NotApplicable, ChecklistScaleLevel.Favorite]);
    expect(
      resolveItemScales(BASE_SCALES, itemWithRef, { binary: scaleSetBinary }).map((s) =>
        getScaleAnswerValue(s),
      ),
    ).toEqual([ChecklistScaleLevel.Curious]);
    expect(
      resolveItemScales(BASE_SCALES, defaultItem, { binary: scaleSetBinary }).map((s) => s.id),
    ).toEqual([ChecklistScaleLevel.HardLimit, ChecklistScaleLevel.Enjoy]);
    expect(resolveOrderedScales(BASE_SCALES).map((s) => s.id)).toEqual([
      ChecklistScaleLevel.HardLimit,
      ChecklistScaleLevel.Enjoy,
    ]);
    expect(resolveScaleLabel(BASE_SCALES[0], {})).toBe('Gosto');
    expect(resolveScaleLabel(BASE_SCALES[0], { enjoy: 'Apreciado' })).toBe('Apreciado');
  });

  // Cenário: Coleta de valores de escala aceitos dinamicamente a partir do schema ativo.
  // Objetivo: Incluir os níveis de schema.scales, scaleSets e item.scales (com fallback built-in quando null); o 0 (not_applicable) é válido.
  it('should collect all valid scale IDs and values dynamically across schema, scaleSets, and items', () => {
    expect(collectValidScaleValues(null).has(ChecklistScaleLevel.NotApplicable)).toBe(true);

    const dynamicSchema: ChecklistSchema = {
      schemaVersion: '1.0.0',
      scales: BASE_SCALES,
      scaleSets: {
        custom_set: [
          {
            id: ChecklistScaleLevel.SoftLimit,
            value: ChecklistScaleLevel.SoftLimit,
            order: 1,
            color: '#000000',
            contrastColor: '#FFFFFF',
            icon: 'fa-solid fa-star',
          },
        ],
      },
      groups: [
        buildGroup({
          id: 'g1',
          order: 1,
          defaultDualRole: false,
          rolePairId: ChecklistRolePair.General,
          items: [
            {
              id: 'q1',
              type: ChecklistQuestionType.ScaleMatrix,
              scales: [
                {
                  id: ChecklistScaleLevel.NotApplicable,
                  value: ChecklistScaleLevel.NotApplicable,
                  order: 1,
                  color: '#111111',
                  contrastColor: '#FFFFFF',
                  icon: 'fa-solid fa-check',
                },
              ],
            },
          ],
        }),
      ],
    };

    const valid = collectValidScaleValues(dynamicSchema);
    expect(valid.has(ChecklistScaleLevel.HardLimit)).toBe(true);
    expect(valid.has(ChecklistScaleLevel.Enjoy)).toBe(true);
    expect(valid.has(ChecklistScaleLevel.SoftLimit)).toBe(true);
    expect(valid.has(ChecklistScaleLevel.NotApplicable)).toBe(true);
    expect(valid.has(ChecklistScaleLevel.Favorite)).toBe(false);
  });
});
