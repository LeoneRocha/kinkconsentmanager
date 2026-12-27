import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistSchema } from '../../../core/models';
import {
  buildCompleteAnswers,
  buildCompleteTexts,
  COMPLETE_GROUP_COUNT,
  COMPLETE_QUESTION_COUNT,
  expectedGroupIdsForLanguage,
  expectedItemIdsForLanguage,
  flattenSchemaItems,
  loadCompleteSchema,
} from '../../../core/testing/complete-catalog.fixtures';
import { SUPPORTED_I18N_LOCALES } from '../../../core/testing/i18n-bundles.fixtures';
import { FullGridPreviewComponent } from './full-grid-preview.component';

/** Limite folgado (ms) do render com todas as perguntas; estável em CI, serve só para pegar regressões grosseiras. */
const RENDER_BUDGET_MS = 15000;
/** Timeout do Jest maior que o orçamento, para que o `expect` do orçamento dispare antes do corte do teste. */
const TEST_TIMEOUT_MS = 30000;

/** Categorias na ordem exibida; a dividida entre as duas colunas conta uma vez. */
function renderedGroupIds(host: HTMLElement): readonly string[] {
  const ids = Array.from(host.querySelectorAll<HTMLElement>('[data-group-id]')).map(
    (el) => el.dataset['groupId'] ?? '',
  );
  return [...new Set(ids)];
}

type PreviewLayout = 'modern' | 'classic';
const LAYOUTS: readonly PreviewLayout[] = ['modern', 'classic'];

describe('FullGridPreviewComponent with the whole Complete catalog (RC-43)', () => {
  let fixture: ComponentFixture<FullGridPreviewComponent>;
  let schema: ChecklistSchema;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FullGridPreviewComponent],
    }).compileComponents();
    schema = loadCompleteSchema();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe.each(SUPPORTED_I18N_LOCALES)('in %s', (lang) => {
    // Cenário: Completa inteira (todas as perguntas respondidas) renderizada nos dois layouts, com os textos reais do idioma.
    // Objetivo: todos os grupos e perguntas aparecem, os grupos na ordem do orderLanguage e as perguntas em ordem alfabética dentro do grupo, dentro do orçamento de tempo.
    it.each(LAYOUTS)(
      'should render all groups and questions in order with the %s layout',
      async (layout) => {
        // Arrange
        const texts = buildCompleteTexts(lang);
        const expectedGroupIds = expectedGroupIdsForLanguage(schema, texts);
        const started = performance.now();
        fixture = TestBed.createComponent(FullGridPreviewComponent);

        // Act
        fixture.componentRef.setInput('schema', schema);
        fixture.componentRef.setInput('answers', buildCompleteAnswers(schema));
        fixture.componentRef.setInput('texts', texts);
        fixture.componentRef.setInput('layout', layout);
        await fixture.whenStable();
        const elapsed = performance.now() - started;

        // Assert
        const host = fixture.nativeElement as HTMLElement;
        const groupIds = renderedGroupIds(host);
        const renderedItemIds = Array.from(
          host.querySelectorAll<HTMLElement>('[data-item-id]'),
        ).map((el) => el.dataset['itemId']);
        const expectedItemIds = expectedItemIdsForLanguage(schema, texts);
        expect(groupIds).toEqual(expectedGroupIds);
        expect(groupIds).toHaveLength(COMPLETE_GROUP_COUNT);
        expect(renderedItemIds).toHaveLength(COMPLETE_QUESTION_COUNT);
        expect(renderedItemIds).toEqual(expectedItemIds);
        expect(elapsed).toBeLessThan(RENDER_BUDGET_MS);
      },
      TEST_TIMEOUT_MS,
    );
  });

  // Cenário: Completa renderizada em pt-BR e en-US, cujos orderLanguage divergem (fluidos corporais é o 9o e o 5o).
  // Objetivo: a ordem dos grupos muda com o idioma, mas o grupo de escolha (atração) fica em 3o nos dois, antes dos de escala.
  it('should apply a different group order per language', async () => {
    // Arrange
    const orders = new Map<string, readonly string[]>();

    // Act
    for (const lang of ['pt-BR', 'en-US']) {
      fixture = TestBed.createComponent(FullGridPreviewComponent);
      fixture.componentRef.setInput('schema', schema);
      fixture.componentRef.setInput('answers', {});
      fixture.componentRef.setInput('texts', buildCompleteTexts(lang));
      await fixture.whenStable();
      const host = fixture.nativeElement as HTMLElement;
      orders.set(lang, renderedGroupIds(host));
    }

    // Assert
    expect(orders.get('pt-BR')).not.toEqual(orders.get('en-US'));
    expect(orders.get('pt-BR')?.indexOf('grp_attraction_fantasy')).toBe(2);
    expect(orders.get('en-US')?.indexOf('grp_attraction_fantasy')).toBe(2);
    expect(orders.get('pt-BR')?.indexOf('grp_body_fluids')).toBe(8);
    expect(orders.get('en-US')?.indexOf('grp_body_fluids')).toBe(4);
  });

  // Cenário: Completa sem nenhuma resposta.
  // Objetivo: todas as perguntas ainda aparecem (como não respondidas), sem perda.
  it('should render every question even when none is answered', async () => {
    // Arrange
    fixture = TestBed.createComponent(FullGridPreviewComponent);
    fixture.componentRef.setInput('schema', schema);
    fixture.componentRef.setInput('answers', {});
    fixture.componentRef.setInput('texts', buildCompleteTexts('pt-BR'));

    // Act
    await fixture.whenStable();

    // Assert
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('[data-item-id]')).toHaveLength(flattenSchemaItems(schema).length);
  });
});
