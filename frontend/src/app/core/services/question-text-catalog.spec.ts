import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService, TranslationObject } from '@ngx-translate/core';
import rawSchema from '../../../assets/schemas/checklist-v1.json';
import { ChecklistSchema } from '../models';
import { loadLocaleBundle, SUPPORTED_I18N_LOCALES } from '../testing/i18n-bundles.fixtures';
import { I18nService } from './i18n.service';
import { I18nQuestionTextProvider } from './question-text-providers/i18n-question-text.provider';
import { buildQuestionTextKey } from './question-text-providers/question-text-provider.contract';
import { QuestionTextService } from './question-text.service';

describe('QuestionTextService x real catalog x i18n bundles', () => {
  const catalog = rawSchema as unknown as ChecklistSchema;
  const bundles = SUPPORTED_I18N_LOCALES.map((lang) => loadLocaleBundle(lang));

  let provider: I18nQuestionTextProvider;
  let service: QuestionTextService;
  let i18n: I18nService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    });
    const translate = TestBed.inject(TranslateService);
    for (const bundle of bundles) {
      translate.setTranslation(bundle.lang, {
        ...bundle.mergedUi,
        ...bundle.groups,
        ...bundle.questions,
      } as TranslationObject);
    }
    i18n = TestBed.inject(I18nService);
    provider = TestBed.inject(I18nQuestionTextProvider);
    service = TestBed.inject(QuestionTextService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  // Cenário: catálogo 1.1.0 real cruzado com os bundles de i18n em pt-BR, en-US e es-ES.
  // Objetivo: Garantir que toda languageStringKey tenha texto próprio (sem fallback) no provider i18n.
  it('should resolve every languageStringKey of the real catalog in all supported languages', () => {
    for (const lang of SUPPORTED_I18N_LOCALES) {
      for (const group of catalog.groups) {
        for (const field of ['groupTitle', 'groupDescription'] as const) {
          const key = buildQuestionTextKey(field, group.languageStringKey);
          expect(provider.resolveSync(key, lang)?.trim().length ?? 0).toBeGreaterThan(0);
        }

        for (const item of group.items) {
          for (const field of ['questionLabel', 'questionHelp'] as const) {
            const key = buildQuestionTextKey(field, item.languageStringKey);
            expect(provider.resolveSync(key, lang)?.trim().length ?? 0).toBeGreaterThan(0);
          }

          for (const option of item.options ?? []) {
            const key = buildQuestionTextKey('optionLabel', option.languageStringKey);
            expect(provider.resolveSync(key, lang)?.trim().length ?? 0).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  // Cenário: troca de idioma com o catálogo real.
  // Objetivo: Garantir que os atalhos devolvam texto traduzido (diferente da chave) em cada idioma.
  it('should return translated shortcuts instead of the key for every language', () => {
    const group = catalog.groups[0];
    const item = group.items[0];

    for (const lang of SUPPORTED_I18N_LOCALES) {
      i18n.setLanguage(lang);

      expect(service.groupTitle(group)).not.toBe(group.languageStringKey);
      expect(service.groupDescription(group).length).toBeGreaterThan(0);
      expect(service.questionLabel(item)).not.toBe(item.languageStringKey);
      expect(service.questionHelp(item).length).toBeGreaterThan(0);
    }
  });
});
