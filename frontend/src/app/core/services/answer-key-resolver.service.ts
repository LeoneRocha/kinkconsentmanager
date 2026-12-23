import { computed, inject, Injectable } from '@angular/core';
import { ChecklistSchema, ChoiceOptionDefinition, ItemDefinition } from '../models';
import { ChecklistCatalogService } from './checklist-catalog.service';

/**
 * Par de chaves de uma resposta: UID (v2) e ID legado (v1). Tipo estrutural local, sem acoplar
 * ao `ItemResponseValue`.
 */
export interface AnswerKeyPair {
  readonly questionUid?: string;
  readonly legacyId?: string;
  readonly selectedOption?: string;
  readonly selectedOptions?: readonly string[];
  readonly selectedOptionUid?: string | null;
  readonly selectedOptionUids?: readonly (string | null)[];
}

/** Consulta de chaves de pergunta e opção (UID e ID legado); implementada pelo resolvedor do catálogo ativo e por `SchemaKeyLookup`. */
export interface AnswerKeyLookup {
  itemByKey(key: string): ItemDefinition | null;
  optionUid(questionUid: string, idOrUid: string): string | null;
  optionLegacyId(questionUid: string, uidOrId: string): string | null;
}

/**
 * Consulta de chaves sobre um catálogo específico, sem depender do catálogo ativo do `ChecklistCatalogService`.
 * Serve para ler dados de outra edição (ex.: link compartilhado) sem trocar a edição ativa do usuário.
 */
export class SchemaKeyLookup implements AnswerKeyLookup {
  private readonly byUid = new Map<string, ItemDefinition>();
  private readonly byLegacyId = new Map<string, ItemDefinition>();

  constructor(schema: ChecklistSchema | null) {
    for (const group of schema?.groups ?? []) {
      for (const item of group.items) {
        this.byUid.set(item.questionUid, item);
        this.byLegacyId.set(item.id, item);
      }
    }
  }

  /** Item por UID ou ID legado. */
  itemByKey(key: string): ItemDefinition | null {
    return this.byUid.get(key) ?? this.byLegacyId.get(key) ?? null;
  }

  /** Converte um ID legado (ou UID) de opção no UID da opção dentro da pergunta; `null` se desconhecido. */
  optionUid(questionUid: string, idOrUid: string): string | null {
    return this.findOption(questionUid, idOrUid)?.optionUid ?? null;
  }

  /** Converte um UID (ou ID legado) de opção no ID legado da opção dentro da pergunta; `null` se desconhecido. */
  optionLegacyId(questionUid: string, uidOrId: string): string | null {
    return this.findOption(questionUid, uidOrId)?.id ?? null;
  }

  /** Procura a opção da pergunta por UID ou ID legado. */
  findOption(questionUid: string, key: string): ChoiceOptionDefinition | null {
    const item = this.itemByKey(questionUid);
    return item?.options?.find((o) => o.optionUid === key || o.id === key) ?? null;
  }
}

/**
 * Converte chaves de pergunta e opção entre UID (v2) e ID legado (v1), sobre o catálogo carregado
 * pelo `ChecklistCatalogService`. Chaves desconhecidas devolvem `null`.
 */
@Injectable({ providedIn: 'root' })
export class AnswerKeyResolver {
  private readonly catalog = inject(ChecklistCatalogService);
  /** Consulta recalculada automaticamente quando o catálogo atual muda. */
  private readonly lookup = computed(() => new SchemaKeyLookup(this.catalog.current()));

  /** Item por UID ou ID legado. */
  itemByKey(key: string): ItemDefinition | null {
    return this.lookup().itemByKey(key);
  }

  /** Converte um ID legado (ou UID) no UID da pergunta; `null` se desconhecido. */
  toQuestionUid(idOrUid: string): string | null {
    return this.itemByKey(idOrUid)?.questionUid ?? null;
  }

  /** Converte um UID (ou ID legado) no ID legado da pergunta; `null` se desconhecido. */
  toLegacyId(uidOrId: string): string | null {
    return this.itemByKey(uidOrId)?.id ?? null;
  }

  /** Converte um ID legado (ou UID) de opção no UID da opção dentro da pergunta; `null` se desconhecido. */
  optionUid(questionUid: string, idOrUid: string): string | null {
    return this.lookup().optionUid(questionUid, idOrUid);
  }

  /** Converte um UID (ou ID legado) de opção no ID legado da opção dentro da pergunta; `null` se desconhecido. */
  optionLegacyId(questionUid: string, uidOrId: string): string | null {
    return this.lookup().optionLegacyId(questionUid, uidOrId);
  }

  /**
   * Completa o par UID/ID legado de uma resposta. Se os dois discordarem, o UID prevalece.
   * Chaves desconhecidas (por exemplo, `__other__`) são preservadas como vieram.
   */
  normalizePair<T extends AnswerKeyPair>(answer: T, fallbackKey?: string): T & AnswerKeyPair {
    const item = this.resolveItem(answer, fallbackKey);
    if (!item) {
      return answer;
    }

    return {
      ...answer,
      questionUid: item.questionUid,
      legacyId: item.id,
      ...this.normalizeSingleOption(item.questionUid, answer),
      ...this.normalizeMultipleOptions(item.questionUid, answer),
    };
  }

  /** Resolve o item da resposta tentando, em ordem, `questionUid`, `legacyId` e a chave de apoio. */
  private resolveItem(answer: AnswerKeyPair, fallbackKey?: string): ItemDefinition | null {
    const candidates = [answer.questionUid, answer.legacyId, fallbackKey];
    for (const candidate of candidates) {
      const item = candidate ? this.itemByKey(candidate) : null;
      if (item) {
        return item;
      }
    }
    return null;
  }

  /** Completa o par UID/ID legado da opção única; sem opção na resposta, nada muda. */
  private normalizeSingleOption(
    questionUid: string,
    answer: AnswerKeyPair,
  ): Partial<AnswerKeyPair> {
    if (answer.selectedOptionUid === undefined && answer.selectedOption === undefined) {
      return {};
    }
    const pair = this.resolveOptionPair(
      questionUid,
      answer.selectedOptionUid,
      answer.selectedOption,
    );
    return { selectedOptionUid: pair.uid, selectedOption: pair.legacyId ?? undefined };
  }

  /** Completa os pares UID/ID legado das opções múltiplas, mantendo as duas listas alinhadas. */
  private normalizeMultipleOptions(
    questionUid: string,
    answer: AnswerKeyPair,
  ): Partial<AnswerKeyPair> {
    const uids = answer.selectedOptionUids;
    const legacyIds = answer.selectedOptions;
    if (uids === undefined && legacyIds === undefined) {
      return {};
    }

    const length = Math.max(uids?.length ?? 0, legacyIds?.length ?? 0);
    const pairs = Array.from({ length }, (_, index) =>
      this.resolveOptionPair(questionUid, uids?.[index], legacyIds?.[index]),
    );
    return {
      selectedOptionUids: pairs.map((pair) => pair.uid),
      selectedOptions: pairs.map((pair) => pair.legacyId ?? ''),
    };
  }

  /** Resolve o par da opção pelo UID (que prevalece) ou pelo ID legado; sem correspondência, preserva os valores recebidos. */
  private resolveOptionPair(
    questionUid: string,
    uid: string | null | undefined,
    legacyId: string | undefined,
  ): { uid: string | null; legacyId: string | undefined } {
    const byUid = uid ? this.findOption(questionUid, uid) : null;
    const option = byUid ?? (legacyId ? this.findOption(questionUid, legacyId) : null);
    if (option) {
      return { uid: option.optionUid, legacyId: option.id };
    }
    return { uid: uid ?? null, legacyId };
  }

  /** Procura a opção da pergunta por UID ou ID legado. */
  private findOption(questionUid: string, key: string): ChoiceOptionDefinition | null {
    return this.lookup().findOption(questionUid, key);
  }
}
