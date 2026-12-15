import { GroupDefinition, ItemDefinition, ItemResponseValue } from '../models';
import { buildGroup } from '../testing/checklist-schema.fixtures';
import {
  countGroupAnsweredItems,
  isGroupFilled,
  isQuestionAnswered,
  isQuestionFilled,
} from './checklist-view.helpers';
import {
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
} from '../models/enums';

describe('checklist-view.helpers (prefilled)', () => {
  const group: GroupDefinition = buildGroup({
    id: 'g1',
    items: [
      { id: 'notes', type: ChecklistQuestionType.RestrictedText },
      { id: 'safeword', type: ChecklistQuestionType.SingleChoice, options: ['traffic_light'] },
    ],
  });
  const textItem: ItemDefinition = group.items[0];

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: resposta com valor e status prefilled.
  // Objetivo: está preenchida, mas ainda não conta como respondida.
  it('should treat a prefilled value as filled but not answered', () => {
    const answer: ItemResponseValue = {
      customText: 'x',
      reviewStatus: ChecklistReviewStatusType.Prefilled,
    };

    expect(isQuestionFilled(textItem, answer)).toBe(true);
    expect(isQuestionAnswered(textItem, answer)).toBe(false);
  });

  // Cenário: resposta com valor e status reviewed, ou sem status.
  // Objetivo: conta como preenchida e como respondida.
  it('should treat reviewed and legacy answers as answered', () => {
    expect(
      isQuestionAnswered(textItem, {
        customText: 'x',
        reviewStatus: ChecklistReviewStatusType.Reviewed,
      }),
    ).toBe(true);
    expect(isQuestionAnswered(textItem, { customText: 'x' })).toBe(true);
  });

  // Cenário: resposta ausente ou só com o status.
  // Objetivo: nem preenchida nem respondida.
  it('should not fill or answer missing and value-less entries', () => {
    expect(isQuestionFilled(textItem, undefined)).toBe(false);
    expect(isQuestionFilled(textItem, { reviewStatus: ChecklistReviewStatusType.Prefilled })).toBe(
      false,
    );
    expect(isQuestionAnswered(textItem, undefined)).toBe(false);
  });

  // Cenário: grupo com uma pré-preenchida e uma respondida.
  // Objetivo: o grupo está preenchido, mas a contagem de respondidas ignora a pré-preenchida.
  it('should fill the group with prefilled values while counting only answered items', () => {
    const answers: Record<string, ItemResponseValue> = {
      notes: { customText: 'x', reviewStatus: ChecklistReviewStatusType.Prefilled },
      safeword: { selectedOption: 'traffic_light' },
    };

    expect(isGroupFilled(group, answers)).toBe(true);
    expect(countGroupAnsweredItems(group, answers)).toBe(1);
    expect(isGroupFilled(group, { safeword: { selectedOption: 'traffic_light' } })).toBe(false);
  });

  // Cenário: matriz de escala respondida apenas com NotApplicable (valor 0), em primária ou secundária.
  // Objetivo: o 0 é resposta válida: a pergunta conta como preenchida e respondida, e sem escala fica vazia.
  it('should treat NotApplicable (0) as a filled scale answer', () => {
    const scaleItem: ItemDefinition = buildGroup({
      id: 'g_scale',
      items: [{ id: 'rope', type: ChecklistQuestionType.ScaleMatrix }],
    }).items[0];

    expect(
      isQuestionFilled(scaleItem, { primaryScale: ChecklistScaleLevelType.NotApplicable }),
    ).toBe(true);
    expect(
      isQuestionFilled(scaleItem, { secondaryScale: ChecklistScaleLevelType.NotApplicable }),
    ).toBe(true);
    expect(
      isQuestionAnswered(scaleItem, { primaryScale: ChecklistScaleLevelType.NotApplicable }),
    ).toBe(true);
    expect(isQuestionFilled(scaleItem, {})).toBe(false);
  });
});
