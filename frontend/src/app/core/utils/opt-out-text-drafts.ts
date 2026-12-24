import { ItemResponseValue } from '../models';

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

  /** Guarda os textos atuais; sem texto novo, mantém o rascunho anterior. */
  remember(itemId: string, answer: ItemResponseValue | undefined): void {
    if (!answer?.customText && !answer?.otherText) {
      return;
    }
    this.drafts.set(itemId, { customText: answer.customText, otherText: answer.otherText });
  }

  /** Devolve e descarta o texto livre guardado da pergunta. */
  takeCustomText(itemId: string): string | undefined {
    const text = this.drafts.get(itemId)?.customText;
    this.forget(itemId);
    return text;
  }

  /** Devolve e descarta o texto de "outro" guardado da pergunta. */
  takeOtherText(itemId: string): string | undefined {
    const text = this.drafts.get(itemId)?.otherText;
    this.forget(itemId);
    return text;
  }

  /** Descarta o rascunho (restaurado, ou a pessoa limpou a resposta). */
  forget(itemId: string): void {
    this.drafts.delete(itemId);
  }
}
