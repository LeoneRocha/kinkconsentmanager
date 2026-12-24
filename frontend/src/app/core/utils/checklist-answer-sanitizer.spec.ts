import { ItemResponseValue } from '../models';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistScaleLevelType,
} from '../models/enums';
import { flattenSchemaItems, loadCompleteSchema } from '../testing/complete-catalog.fixtures';
import {
  convertLegacyScaleAnswer,
  convertSingleChoiceAnswer,
  LEGACY_SCALE_CHOICE_MAP,
  sanitizeResponseFields,
} from './checklist-answer-sanitizer';

const ITEMS = new Map(flattenSchemaItems(loadCompleteSchema()).map((item) => [item.id, item]));

const ALL_SCALES = [
  ChecklistScaleLevelType.NotApplicable,
  ChecklistScaleLevelType.HardLimit,
  ChecklistScaleLevelType.SoftLimit,
  ChecklistScaleLevelType.Curious,
  ChecklistScaleLevelType.Enjoy,
  ChecklistScaleLevelType.Favorite,
];

/** Sufixos das opções de dúvida, os únicos destinos além da opção mais protetora. */
const DOUBT_OPTION_SUFFIXES = ['_maybe_talk', '_curious'];

describe('convertLegacyScaleAnswer', () => {
  const photos = ITEMS.get('item_photos_videos')!;
  const chosen = photos.options![0].id;

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe.each([...LEGACY_SCALE_CHOICE_MAP])('%s', (itemId, targets) => {
    const item = ITEMS.get(itemId)!;

    // Cenário: resposta antiga em escala, em cada um dos seis valores (0 incluído).
    // Objetivo: vai para a opção do mapa da pergunta, ou é descartada; as escalas somem.
    it.each(ALL_SCALES)('should convert or discard scale %s as mapped', (scale) => {
      // Arrange
      const response: ItemResponseValue = { primaryScale: scale, secondaryScale: scale };
      const expected = item.options?.find((option) => option.id === targets[scale]);

      // Act
      const result = convertLegacyScaleAnswer(response, item);

      // Assert
      const converted = expected
        ? { selectedOption: expected.id, selectedOptionUid: expected.optionUid }
        : {};
      expect(result).toEqual(
        scale === ChecklistScaleLevelType.NotApplicable
          ? { optOut: ChecklistOptOutType.NotApplicable }
          : converted,
      );
    });

    // Cenário: mapa da pergunta confrontado com as opções do catálogo.
    // Objetivo: só 0 (recusa), 1, 2 e 3 convertem; o Limite Rígido vai para a opção mais protetora e nenhum destino é
    // afirmativo (só a mais protetora ou a de dúvida).
    it('should only map the limit and curiosity scales to protective or doubt options', () => {
      const optionIds = item.options?.map((option) => option.id) ?? [];
      const allowed = optionIds.filter(
        (id, index) => index === 0 || DOUBT_OPTION_SUFFIXES.some((suffix) => id.endsWith(suffix)),
      );

      expect(Object.keys(targets).map(Number)).toEqual([
        ChecklistScaleLevelType.NotApplicable,
        ChecklistScaleLevelType.HardLimit,
        ChecklistScaleLevelType.SoftLimit,
        ChecklistScaleLevelType.Curious,
      ]);
      expect(targets[ChecklistScaleLevelType.HardLimit]).toBe(optionIds[0]);
      expect(targets[ChecklistScaleLevelType.NotApplicable]).toBe(
        ChecklistOptOutType.NotApplicable,
      );
      for (const target of Object.values(targets).filter((value) => typeof value === 'string')) {
        expect(allowed).toContain(target);
      }
    });
  });

  // Cenário: resposta que já tem opção escolhida e ainda carrega a escala antiga.
  // Objetivo: a opção prevalece e as escalas (inclusive as brutas) são removidas.
  it('should keep an existing selected option over the legacy scale', () => {
    const result = convertLegacyScaleAnswer(
      {
        selectedOption: chosen,
        primaryScale: ChecklistScaleLevelType.HardLimit,
        rawPrimaryScale: 'x',
        rawSecondaryScale: 'y',
      },
      photos,
    );

    expect(result).toEqual({ selectedOption: chosen });
  });

  // Cenário: só a escala secundária preenchida.
  // Objetivo: não há conversão a partir dela; a escala é removida.
  it('should drop a secondary scale without creating an answer', () => {
    const result = convertLegacyScaleAnswer(
      { secondaryScale: ChecklistScaleLevelType.HardLimit },
      photos,
    );

    expect(result).toEqual({});
  });

  // Cenário: pergunta fora da lista, sem item conhecido, ou catálogo que ainda a declara como escala.
  // Objetivo: a resposta passa sem alteração.
  it('should leave other questions untouched', () => {
    const response: ItemResponseValue = { primaryScale: ChecklistScaleLevelType.HardLimit };
    const other = ITEMS.get('item_safer_sex_barriers')!;

    expect(convertLegacyScaleAnswer(response, other)).toBe(response);
    expect(convertLegacyScaleAnswer(response, null)).toBe(response);
    expect(
      convertLegacyScaleAnswer(response, { ...photos, type: ChecklistQuestionType.ScaleMatrix }),
    ).toBe(response);
  });
});

describe('convertSingleChoiceAnswer', () => {
  // Cenário: resposta salva quando a pergunta era de escolha única (com UID, com "Outro" e pré-preenchida).
  // Objetivo: a opção vira uma lista de um item e os outros campos ficam.
  it.each<[ItemResponseValue, ItemResponseValue]>([
    [
      { selectedOption: 'opt_a', selectedOptionUid: 'uid_a', reviewStatus: 0 },
      { selectedOptions: ['opt_a'], selectedOptionUids: ['uid_a'], reviewStatus: 0 },
    ],
    [
      { selectedOption: '__other__', otherText: 'texto' },
      { selectedOptions: ['__other__'], otherText: 'texto' },
    ],
  ])('should turn the saved option %j into a list', (saved, expected) => {
    for (const id of ['item_safeword_system', 'item_safer_sex_barriers']) {
      expect(convertSingleChoiceAnswer(saved, ITEMS.get(id)!)).toEqual(expected);
    }
  });

  // Cenário: lista já existente, recusa, pergunta que segue de escolha única e pergunta desconhecida.
  // Objetivo: a lista prevalece e o resto passa sem alteração.
  it('should keep an existing list and leave other answers untouched', () => {
    const safeword = ITEMS.get('item_safeword_system')!;
    const single: ItemResponseValue = { selectedOption: 'opt_a' };
    const optOut: ItemResponseValue = { optOut: ChecklistOptOutType.NotApplicable };

    expect(convertSingleChoiceAnswer({ ...single, selectedOptions: ['opt_b'] }, safeword)).toEqual({
      selectedOptions: ['opt_b'],
    });
    expect(convertSingleChoiceAnswer(optOut, safeword)).toBe(optOut);
    expect(convertSingleChoiceAnswer(single, ITEMS.get('item_photos_videos')!)).toBe(single);
    expect(convertSingleChoiceAnswer(single, null)).toBe(single);
  });
});

describe('sanitizeResponseFields opt-out', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: recusa (número ou string, inclusive o 0) junto de opções e textos.
  // Objetivo: a recusa prevalece e o conteúdo é descartado.
  it.each([
    [0, ChecklistOptOutType.NotApplicable],
    [1, ChecklistOptOutType.PreferNotToAnswer],
    ['not_applicable', ChecklistOptOutType.NotApplicable],
  ])('should keep opt-out %s and drop options and texts', (raw, expected) => {
    // Arrange
    const response = {
      optOut: raw,
      selectedOption: 'a',
      selectedOptionUid: 'u',
      selectedOptions: ['a'],
      selectedOptionUids: ['u'],
      otherText: 'other',
      customText: 'text',
    };

    // Act
    const result = sanitizeResponseFields(response);

    // Assert
    expect(result).toEqual({ optOut: expected });
  });

  // Cenário: valor fora do mapa.
  // Objetivo: não vira recusa, o bruto é preservado e o conteúdo fica.
  it('should preserve an unknown opt-out as raw and keep the content', () => {
    // Arrange
    const response = { optOut: 7, customText: 'text' };

    // Act
    const result = sanitizeResponseFields(response);

    // Assert
    expect(result).toEqual({ rawOptOut: 7, customText: 'text' });
  });
});
