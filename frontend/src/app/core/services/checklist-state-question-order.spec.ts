import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { SupportedLanguage } from '../models';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../models/enums';
import { buildGroup, buildSchema } from '../testing/checklist-schema.fixtures';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistStateService } from './checklist-state.service';
import { I18nService } from './i18n.service';

const LABELS: Readonly<Record<SupportedLanguage, readonly [string, string, string]>> = {
  'pt-BR': ['Zebra', 'Água', 'Banana'],
  'en-US': ['Apple', 'Water', 'Banana'],
  'es-ES': ['Cebra', 'Agua', 'Plátano'],
};
const EXPECTED: readonly [SupportedLanguage, readonly string[]][] = [
  ['pt-BR', ['item_b', 'item_c', 'item_a']],
  ['en-US', ['item_a', 'item_c', 'item_b']],
  ['es-ES', ['item_b', 'item_a', 'item_c']],
];

const buildCatalog = (versionType: ChecklistVersionType) =>
  buildSchema({
    versionType,
    groups: [
      buildGroup({ id: 'grp_first', order: 1, items: [{ id: 'item_first' }] }),
      buildGroup({
        id: 'grp_letters',
        order: 2,
        items: [{ id: 'item_a' }, { id: 'item_b' }, { id: 'item_c' }],
      }),
    ],
  });

describe('ChecklistStateService question order', () => {
  let state: ChecklistStateService;
  let i18n: I18nService;

  const letterIds = (): string[] => state.schema()!.groups[1].items.map((item) => item.id);

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    });
    const translate = TestBed.inject(TranslateService);
    for (const [lang, [a, b, c]] of Object.entries(LABELS)) {
      translate.setTranslation(lang, {
        items: { item_a: { label: a }, item_b: { label: b }, item_c: { label: c } },
      });
    }
    state = TestBed.inject(ChecklistStateService);
    i18n = TestBed.inject(I18nService);
    i18n.setLanguage('pt-BR');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  // Cenário: troca de idioma com respostas dadas e a segunda categoria ativa.
  // Objetivo: as perguntas reordenam; respostas, progresso e categoria ficam como estavam.
  it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Complete])(
    'should reorder questions of edition %s on language change, keeping progress and category',
    (versionType) => {
      // Arrange
      state.initializeSchema(buildCatalog(versionType));
      state.setItemAnswer('item_a', { primaryScale: ChecklistScaleLevelType.Enjoy });
      state.setActiveCategory(1);
      const progress = state.progressPercentage();

      for (const [lang, expected] of EXPECTED) {
        // Act
        i18n.setLanguage(lang);

        // Assert
        expect(letterIds()).toEqual(expected);
        expect(state.progressPercentage()).toBe(progress);
        expect(state.answeredItemsCount()).toBe(1);
        expect(state.activeCategoryIndex()).toBe(1);
      }
    },
  );

  // Cenário: checklist montado por uma pessoa ou modelo pronto.
  // Objetivo: a ordem gravada vale em qualquer idioma.
  it.each([ChecklistVersionType.UserCustom, ChecklistVersionType.TemplateCustom])(
    'should keep the numeric order for edition %s',
    (versionType) => {
      state.initializeSchema(buildCatalog(versionType));

      for (const [lang] of EXPECTED) {
        i18n.setLanguage(lang);

        expect(letterIds()).toEqual(['item_a', 'item_b', 'item_c']);
      }
    },
  );

  // Cenário: as mesmas respostas serializadas nos três idiomas.
  // Objetivo: a ordem de tela não muda o payload enviado à nuvem.
  it('should serialize the same payload in the three languages', () => {
    // Arrange
    const catalog = buildCatalog(ChecklistVersionType.Minimal);
    jest.spyOn(TestBed.inject(ChecklistCatalogService), 'current').mockReturnValue(catalog);
    state.initializeSchema(catalog);
    for (const itemId of ['item_c', 'item_a', 'item_b']) {
      state.setItemAnswer(itemId, { primaryScale: ChecklistScaleLevelType.Enjoy });
    }
    const payloads = TestBed.inject(ChecklistAnswersPayloadService);

    // Act
    const serialized = EXPECTED.map(([lang]) => {
      i18n.setLanguage(lang);
      return payloads.serialize(state.answers());
    });

    // Assert
    expect(new Set(serialized).size).toBe(1);
  });
});
