import rawMinimal from '../../../../assets/schemas/checklist-v1.json';
import rawComplete from '../../../../assets/schemas/checklist-v1-complete.json';
import { loadLocaleBundle } from '../../testing/i18n-bundles.fixtures';
import { ChecklistQuestionType } from '../enums';

interface CatalogView {
  readonly groups: readonly {
    readonly items: readonly { readonly id: string; readonly type: ChecklistQuestionType }[];
  }[];
}

const SCALE_IDS = [
  ...new Set(
    [rawMinimal, rawComplete]
      .flatMap((catalog) => (catalog as unknown as CatalogView).groups)
      .flatMap((group) => group.items)
      .filter((item) => item.type === ChecklistQuestionType.ScaleMatrix)
      .map((item) => item.id),
  ),
];

/** Títulos iguais ao inglês: repetir o termo entre parênteses não acrescentaria nada. */
const SAME_AS_ENGLISH_IDS: readonly string[] = [
  'item_pet_play',
  'item_fear_play',
  'item_strap_on_pegging',
  'item_rp_free_use',
  'item_rp_raceplay',
  'item_gangbang',
  'item_bukkake',
  'item_sleep_play',
  'item_enemas',
  'item_zentai',
];

/** Termos que diferem do título em en-US sem os parênteses. */
const TERM_EXCEPTIONS: Readonly<Record<string, string>> = {
  item_dirty_talk: 'Dirty talk',
  item_play_piercing: 'Play piercing',
  item_rp_age_play: 'Ageplay',
  item_rp_breeding: 'Breeding',
  item_cuckold_scenes: 'Cuckold / cuckquean',
  item_glory_hole_anonymity: 'Glory hole',
  item_fire_play: 'Fire play',
  item_foot_fetish: 'Foot fetish',
  item_blood_cutting: 'Bloodplay',
};

/** Siglas que acompanham o termo, como em "(Masturbation instructions, JOI)". */
const ACRONYMS: Readonly<Record<string, string>> = {
  item_electro_stimulation: 'E-stim',
  item_cnc_roleplay: 'CNC',
  item_masturbation_instructions: 'JOI',
  item_slave_training: 'M/s',
  item_caregiver_little: 'DD/lg',
};

/** Marca de gênero colada à palavra, como em "cuidador(a)": não conta como parêntese. */
const GENDER_SUFFIX = /(?<=\p{L})\((?:a|as|o|os)\)/gu;

describe('Scale question titles with the original English term', () => {
  const english = loadLocaleBundle('en-US').dict.items;
  const englishTerm = (id: string): string =>
    TERM_EXCEPTIONS[id] ?? english[id].label.replace(/\s*\([^)]*\)/g, '').trim();
  const expectedEnding = (id: string): string => {
    const acronym = ACRONYMS[id];
    return acronym ? ` (${englishTerm(id)}, ${acronym})` : ` (${englishTerm(id)})`;
  };
  const translatedIds = SCALE_IDS.filter((id) => !SAME_AS_ENGLISH_IDS.includes(id));

  describe.each(['pt-BR', 'es-ES'])('%s', (locale) => {
    const items = loadLocaleBundle(locale).dict.items;

    // Cenário: toda pergunta de escala traduzida termina com o termo original entre parênteses.
    it('should end every translated scale question title with the English term', () => {
      // Arrange
      const endsWithTerm = (id: string): boolean => {
        const ending = expectedEnding(id);
        const { label } = items[id];
        return label.endsWith(ending) && label.length > ending.length;
      };

      // Act
      const missing = translatedIds.filter((id) => !endsWithTerm(id));

      // Assert
      expect(translatedIds.length).toBeGreaterThan(0);
      expect(missing).toEqual([]);
    });

    // Cenário: os títulos iguais ao inglês ficam sem parênteses e idênticos ao en-US.
    it('should keep the titles that match English identical to the en-US ones', () => {
      // Arrange
      const expected = SAME_AS_ENGLISH_IDS.map((id) => english[id].label);

      // Act
      const labels = SAME_AS_ENGLISH_IDS.map((id) => items[id].label);

      // Assert
      expect(labels).toEqual(expected);
    });

    // Cenário: o título fica legível, com um único parêntese.
    it('should keep at most one parenthesis in every scale question title', () => {
      // Arrange
      const parentheses = (label: string): number =>
        label.replace(GENDER_SUFFIX, '').split('(').length - 1;

      // Act
      const crowded = SCALE_IDS.filter((id) => parentheses(items[id].label) > 1);

      // Assert
      expect(crowded).toEqual([]);
    });
  });
});
