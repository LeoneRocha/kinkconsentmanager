import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistSchema } from '../../../../core/models';
import { sortGroupsForLanguage } from '../../../../core/utils/group-order.helpers';
import {
  buildCompleteAnswers,
  buildCompleteTexts,
  COMPLETE_GROUP_COUNT,
  COMPLETE_QUESTION_COUNT,
  expectedGroupIdsForLanguage,
  loadCompleteSchema,
} from '../../../../core/testing/complete-catalog.fixtures';
import { SUPPORTED_I18N_LOCALES } from '../../../../core/testing/i18n-bundles.fixtures';
import { DynamicQuestionItemComponent } from '../../../../shared/components';
import { FullViewContainerComponent } from './full-view-container.component';

/** Limite folgado (ms) do render do preenchimento com as 186 perguntas; só pega regressões grosseiras. */
const RENDER_BUDGET_MS = 20000;
/** Timeout do Jest maior que o orçamento, para que o `expect` do orçamento dispare antes do corte do teste. */
const TEST_TIMEOUT_MS = 40000;

describe('FullViewContainerComponent with the whole Complete catalog (RC-43)', () => {
  let fixture: ComponentFixture<FullViewContainerComponent>;
  let schema: ChecklistSchema;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FullViewContainerComponent],
    }).compileComponents();
    schema = loadCompleteSchema();
    fixture = TestBed.createComponent(FullViewContainerComponent);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: grade de preenchimento da Completa (14 grupos, 186 perguntas) com os grupos na ordem do idioma e as respostas completas.
  // Objetivo: todos os grupos e perguntas aparecem na ordem do orderLanguage, com cada pergunta renderizada na ordem esperada, dentro do orçamento de tempo.
  it.each(SUPPORTED_I18N_LOCALES)(
    'should render every group and question in the language order in %s',
    async (lang) => {
      // Arrange
      const texts = buildCompleteTexts(lang);
      const orderedGroups = sortGroupsForLanguage(
        schema.groups,
        schema.versionType,
        texts.groupOrders,
      );
      const expectedGroupIds = expectedGroupIdsForLanguage(schema, texts);
      const expectedItemIds = orderedGroups.flatMap((group) => group.items.map((item) => item.id));
      const started = performance.now();

      // Act
      fixture.componentRef.setInput('groups', orderedGroups);
      fixture.componentRef.setInput('scales', schema.scales);
      fixture.componentRef.setInput('answers', buildCompleteAnswers(schema));
      fixture.componentRef.setInput('texts', texts);
      fixture.componentRef.setInput('noResultsText', 'none');
      fixture.componentRef.setInput('finishLabel', 'finish');
      await fixture.whenStable();
      const elapsed = performance.now() - started;

      // Assert
      const host = fixture.nativeElement as HTMLElement;
      const sections = Array.from(host.querySelectorAll<HTMLElement>('.full-view__section'));
      const questions = fixture.debugElement.queryAll(By.directive(DynamicQuestionItemComponent));
      const renderedItemIds = questions.map(
        (question) => (question.componentInstance as DynamicQuestionItemComponent).item().id,
      );
      expect(sections.map((el) => el.id)).toEqual(
        expectedGroupIds.map((id) => `checklist-group-${id}`),
      );
      expect(sections).toHaveLength(COMPLETE_GROUP_COUNT);
      expect(questions).toHaveLength(COMPLETE_QUESTION_COUNT);
      expect(renderedItemIds).toEqual(expectedItemIds);
      expect(elapsed).toBeLessThan(RENDER_BUDGET_MS);
    },
    TEST_TIMEOUT_MS,
  );
});
