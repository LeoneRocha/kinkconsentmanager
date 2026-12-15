import {
  buildGroup,
  buildItem,
  buildOption,
  buildSchema,
  fixtureUid,
} from './checklist-schema.fixtures';
import { ChecklistItemOriginType, ChecklistQuestionType } from '../models/enums';

const GUID_V4 = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';

describe('checklist-schema fixtures', () => {
  // Cenário: Geração de UIDs determinísticos a partir do id.
  // Objetivo: Garantir formato <tipo>_<guid v4> e estabilidade entre chamadas.
  it('should build valid and deterministic UIDs', () => {
    expect(fixtureUid('group', 'g1')).toMatch(new RegExp(`^group_${GUID_V4}$`));
    expect(fixtureUid('question', 'q1')).toMatch(new RegExp(`^question_${GUID_V4}$`));
    expect(fixtureUid('option', 'o1')).toMatch(new RegExp(`^option_${GUID_V4}$`));
    expect(fixtureUid('question', 'q1')).toBe(fixtureUid('question', 'q1'));
    expect(fixtureUid('question', 'q1')).not.toBe(fixtureUid('question', 'q2'));
  });

  // Cenário: Montagem de grupo com pergunta e opções em string legada.
  // Objetivo: Garantir que UIDs, languageStringKey, ordem e vínculos pai/filho sejam coerentes.
  it('should wire group, item and option identities consistently', () => {
    const group = buildGroup({
      id: 'grp_a',
      items: [
        { id: 'item_a', type: ChecklistQuestionType.SingleChoice, options: ['opt_a', 'opt_b'] },
      ],
    });
    const item = group.items[0];

    expect(item.groupUid).toBe(group.groupUid);
    expect(item.languageStringKey).toBe('item_a');
    expect(item.order).toBe(1);
    expect(item.options?.map((o) => o.questionUid)).toEqual([item.questionUid, item.questionUid]);
    expect(item.options?.map((o) => o.order)).toEqual([1, 2]);
    expect(buildOption({ id: 'opt_x' }).languageStringKey).toBe('opt_x');
    expect(buildItem({ id: 'solo' }).origin).toBe(ChecklistItemOriginType.Base);
    expect(buildSchema().schemaVersion).toBe('2.0');
  });
});
