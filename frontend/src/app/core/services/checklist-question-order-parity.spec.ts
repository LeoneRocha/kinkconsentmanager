import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { ChecklistFlattenService } from '../../features/export/services/checklist-flatten.service';
import { FullGridPreviewComponent } from '../../shared/components/full-grid-preview';
import { SupportedLanguage } from '../models';
import {
  buildCompleteTexts,
  expectedItemIdsForLanguage,
  loadCompleteSchema,
} from '../testing/complete-catalog.fixtures';
import { loadLocaleBundle, SUPPORTED_I18N_LOCALES } from '../testing/i18n-bundles.fixtures';
import { ChecklistStateService } from './checklist-state.service';
import { I18nService } from './i18n.service';

/** Timeout folgado: renderiza todas as perguntas. */
const TEST_TIMEOUT_MS = 30000;

describe('Question order parity between state, export rows and preview', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [FullGridPreviewComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  // Cenário: Completa real, em cada idioma, pelos três caminhos que ordenam perguntas.
  // Objetivo: a mesma sequência de IDs na tela, nas exportações e na prévia; a Safeword sem posição fixa no topo.
  it.each(SUPPORTED_I18N_LOCALES)(
    'should list the same question sequence in %s',
    async (lang) => {
      // Arrange
      const bundle = loadLocaleBundle(lang);
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation(lang, {
        ...bundle.mergedUi,
        ...bundle.groups,
        ...bundle.questions,
      } as never);
      const i18n = TestBed.inject(I18nService);
      i18n.setLanguage(lang as SupportedLanguage);
      const catalog = loadCompleteSchema();
      const state = TestBed.inject(ChecklistStateService);
      state.initializeSchema(catalog);
      const texts = i18n.buildResolvedPreviewTexts(catalog, '');
      const fixture: ComponentFixture<FullGridPreviewComponent> =
        TestBed.createComponent(FullGridPreviewComponent);

      // Act
      fixture.componentRef.setInput('schema', catalog);
      fixture.componentRef.setInput('answers', {});
      fixture.componentRef.setInput('texts', texts);
      await fixture.whenStable();
      const fromState = state.schema()!.groups.flatMap((group) => group.items.map((i) => i.id));
      const fromRows = TestBed.inject(ChecklistFlattenService)
        .flatten(catalog, {}, texts)
        .map((row) => row.itemId);
      const fromPreview = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-item-id]'),
      ).map((element) => element.dataset['itemId']);

      // Assert
      expect(fromState).toEqual(expectedItemIdsForLanguage(catalog, buildCompleteTexts(lang)));
      expect(fromRows).toEqual(fromState);
      expect(fromPreview).toEqual(fromState);
      expect(
        state.schema()!.groups.find((g) => g.id === catalog.groups[0].id)!.items[0].id,
      ).not.toBe('item_safeword_system');
    },
    TEST_TIMEOUT_MS,
  );
});
