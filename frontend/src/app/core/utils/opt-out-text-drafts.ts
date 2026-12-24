import { ItemDefinition, ItemResponseValue, optOutPatch } from '../models';
import { ChecklistOptOutType, ChecklistQuestionType } from '../models/enums';

/** Textos que a pessoa tinha escrito numa pergunta antes de recusá-la. */
interface OptOutTextDraft {
  readonly customText?: string;
  readonly otherText?: string;
}

/**
 * Rascunho, só em memória, dos textos apagados por uma recusa. Vive no componente que o instancia: não vai para o
 * estado, o armazenamento, o envio nem as exportações.
 */
export class OptOutTextDrafts {
  private readonly drafts = new Map<string, OptOutTextDraft>();

  /**
   * Patch que marca a recusa, apagando opções e textos (os textos ficam só no rascunho em memória), ou a desmarca,
   * devolvendo o texto livre que a pessoa tinha escrito.
   */
  toggle(
    item: Pick<ItemDefinition, 'id' | 'type'>,
    answer: ItemResponseValue | undefined,
    optOut: ChecklistOptOutType | undefined,
  ): Partial<ItemResponseValue> {
    const patch = optOutPatch(optOut);
    if (optOut !== undefined) {
      this.remember(item.id, answer);
      return patch;
    }
    return item.type === ChecklistQuestionType.RestrictedText
      ? { ...patch, customText: this.take(item.id)?.customText }
      : patch;
  }

  /** Texto de "outro" atual ou, na falta dele, o guardado antes de uma recusa. */
  resumeOtherText(itemId: string, answer: ItemResponseValue | undefined): string {
    return answer?.otherText ?? this.take(itemId)?.otherText ?? '';
  }

  /** Descarta o rascunho (restaurado, ou a pessoa limpou a resposta). */
  forget(itemId: string): void {
    this.drafts.delete(itemId);
  }

  /** Guarda os textos atuais; sem texto novo, mantém o rascunho anterior. */
  private remember(itemId: string, answer: ItemResponseValue | undefined): void {
    if (!answer?.customText && !answer?.otherText) {
      return;
    }
    this.drafts.set(itemId, { customText: answer.customText, otherText: answer.otherText });
  }

  /** Devolve e descarta o rascunho da pergunta. */
  private take(itemId: string): OptOutTextDraft | undefined {
    const draft = this.drafts.get(itemId);
    this.forget(itemId);
    return draft;
  }
}
