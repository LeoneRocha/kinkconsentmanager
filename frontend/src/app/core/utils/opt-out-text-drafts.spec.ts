import { optOutPatch } from '../models';
import { ChecklistOptOutType, ChecklistQuestionType } from '../models/enums';
import { OptOutTextDrafts } from './opt-out-text-drafts';

describe('OptOutTextDrafts', () => {
  const textItem = { id: 'item_text', type: ChecklistQuestionType.RestrictedText };
  const choiceItem = { id: 'item_choice', type: ChecklistQuestionType.SingleChoice };
  let drafts: OptOutTextDrafts;

  beforeEach(() => {
    drafts = new OptOutTextDrafts();
  });

  // Cenário: recusa marcada com 0 (Não se aplica) e com 1 (Prefiro não responder).
  // Objetivo: o patch leva a recusa, apaga opções e textos e o texto fica no rascunho.
  it.each([ChecklistOptOutType.NotApplicable, ChecklistOptOutType.PreferNotToAnswer])(
    'should erase the content and keep a draft when marking opt-out %i',
    (optOut) => {
      // Act
      const patch = drafts.toggle(textItem, { customText: 'secret' }, optOut);

      // Assert
      expect(patch).toStrictEqual(optOutPatch(optOut));
      expect(patch.optOut).toBe(optOut);
      expect(drafts.toggle(textItem, { optOut }, undefined).customText).toBe('secret');
    },
  );

  // Cenário: recusa desmarcada numa pergunta de texto.
  // Objetivo: o texto escrito volta no patch.
  it('should restore the free text when unmarking a text question', () => {
    // Arrange
    drafts.toggle(textItem, { customText: 'secret' }, ChecklistOptOutType.NotApplicable);

    // Act
    const patch = drafts.toggle(textItem, { optOut: ChecklistOptOutType.NotApplicable }, undefined);

    // Assert
    expect(patch).toStrictEqual({ ...optOutPatch(undefined), customText: 'secret' });
  });

  // Cenário: recusa desmarcada numa pergunta de escolha.
  // Objetivo: nada é devolvido no patch e o texto de "outro" segue guardado.
  it('should keep the other text for later when unmarking a choice question', () => {
    // Arrange
    drafts.toggle(choiceItem, { otherText: 'secret' }, ChecklistOptOutType.NotApplicable);

    // Act
    const patch = drafts.toggle(
      choiceItem,
      { optOut: ChecklistOptOutType.NotApplicable },
      undefined,
    );

    // Assert
    expect(patch).toStrictEqual(optOutPatch(undefined));
    expect(drafts.resumeOtherText(choiceItem.id, {})).toBe('secret');
  });

  // Cenário: já existe texto de "outro" na resposta, e também um rascunho.
  // Objetivo: o texto atual prevalece.
  it('should prefer the current other text over the draft', () => {
    // Arrange
    drafts.toggle(choiceItem, { otherText: 'old' }, ChecklistOptOutType.NotApplicable);

    // Act
    const text = drafts.resumeOtherText(choiceItem.id, { otherText: 'current' });

    // Assert
    expect(text).toBe('current');
  });

  // Cenário: sem texto atual e sem rascunho.
  // Objetivo: devolve texto vazio.
  it('should return an empty text without current value or draft', () => {
    // Act
    const text = drafts.resumeOtherText(choiceItem.id, undefined);

    // Assert
    expect(text).toBe('');
  });

  // Cenário: rascunho retomado duas vezes.
  // Objetivo: o rascunho é consumido uma única vez.
  it('should consume the draft only once', () => {
    // Arrange
    drafts.toggle(choiceItem, { otherText: 'secret' }, ChecklistOptOutType.NotApplicable);

    // Act
    const first = drafts.resumeOtherText(choiceItem.id, {});
    const second = drafts.resumeOtherText(choiceItem.id, {});

    // Assert
    expect([first, second]).toEqual(['secret', '']);
  });

  // Cenário: rascunho descartado porque a pessoa limpou a resposta.
  // Objetivo: o texto não volta.
  it('should drop the draft on forget', () => {
    // Arrange
    drafts.toggle(choiceItem, { otherText: 'secret' }, ChecklistOptOutType.NotApplicable);

    // Act
    drafts.forget(choiceItem.id);

    // Assert
    expect(drafts.resumeOtherText(choiceItem.id, {})).toBe('');
  });

  // Cenário: troca de uma recusa pela outra, já sem texto na resposta.
  // Objetivo: o rascunho anterior é mantido.
  it('should keep the draft on a second opt-out without new text', () => {
    // Arrange
    drafts.toggle(textItem, { customText: 'secret' }, ChecklistOptOutType.NotApplicable);

    // Act
    drafts.toggle(
      textItem,
      { optOut: ChecklistOptOutType.NotApplicable },
      ChecklistOptOutType.PreferNotToAnswer,
    );

    // Assert
    expect(drafts.toggle(textItem, undefined, undefined).customText).toBe('secret');
  });

  // Cenário: duas perguntas, só uma com texto guardado no rascunho.
  // Objetivo: o rascunho de uma pergunta não aparece na outra.
  it('should keep the drafts of different questions apart', () => {
    // Arrange
    const otherTextItem = { id: 'item_text_2', type: ChecklistQuestionType.RestrictedText };
    drafts.toggle(textItem, { customText: 'secret' }, ChecklistOptOutType.NotApplicable);
    drafts.toggle(otherTextItem, undefined, ChecklistOptOutType.NotApplicable);

    // Act
    const otherPatch = drafts.toggle(
      otherTextItem,
      { optOut: ChecklistOptOutType.NotApplicable },
      undefined,
    );
    const ownPatch = drafts.toggle(
      textItem,
      { optOut: ChecklistOptOutType.NotApplicable },
      undefined,
    );

    // Assert
    expect(otherPatch).toStrictEqual({ ...optOutPatch(undefined), customText: undefined });
    expect(ownPatch).toStrictEqual({ ...optOutPatch(undefined), customText: 'secret' });
  });
});
