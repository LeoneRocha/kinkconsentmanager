import { inject, Injectable } from '@angular/core';
import {
  ANSWERS_PAYLOAD_FORMAT_VERSION,
  ChecklistAnswersPayload,
  ItemResponseValue,
  ItemDefinition,
  OTHER_OPTION_VALUE,
  ChecklistSchema,
  ChecklistViewModePreference,
} from '../models';
import {
  ChecklistItemOriginType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
} from '../models/enums';
import {
  canonicalOption,
  clampOtherText,
  convertLegacyScaleAnswer,
  convertSingleChoiceAnswer,
  isPlainObject,
  sanitizeResponseFields,
} from '../utils/checklist-answer-sanitizer';
import { fromViewModeType, toTimestamp, toViewModeType } from '../utils/checklist-view-mode.helper';
import { MERGED_QUESTIONS, MergedQuestion } from '../utils/merged-questions';
import { AnswerKeyLookup, AnswerKeyResolver, SchemaKeyLookup } from './answer-key-resolver.service';
import { ChecklistCatalogService } from './checklist-catalog.service';

/** Prefixo dos UIDs de pergunta, usado para reconhecer chaves que não são IDs legados. */
const QUESTION_UID_PREFIX = 'question_';

/** Campos de uma entrada armazenada que só a identificam ou classificam, sem serem resposta. */
const STORED_META_KEYS: ReadonlySet<string> = new Set([
  'questionUid',
  'legacyId',
  'origin',
  'reviewStatus',
]);

/** Campos de opção, sempre reescritos pela reconciliação para que uma opção removida do catálogo não sobreviva. */
const OPTION_KEYS: ReadonlySet<string> = new Set([
  'selectedOption',
  'selectedOptionUid',
  'selectedOptions',
  'selectedOptionUids',
]);

/** Opções de uma resposta já reconciliadas entre ID legado e UID. */
interface ReconciledOptions {
  selectedOption?: string;
  selectedOptionUid?: string;
  selectedOptions?: string[];
  selectedOptionUids?: (string | null)[];
}

/** Contexto de leitura: como resolver chaves e se há catálogo para validar as entradas. */
interface ParseContext {
  readonly lookup: AnswerKeyLookup;
  readonly hasCatalog: boolean;
}

/** Versão mutável de `ItemResponseValue`, usada para montar a resposta passo a passo. */
type MutableResponse = { -readonly [K in keyof ItemResponseValue]: ItemResponseValue[K] };

/** Indica se a resposta tem escala em algum papel; `0` é resposta válida. */
function hasScale(value: ItemResponseValue | undefined): boolean {
  return [
    value?.primaryScale,
    value?.secondaryScale,
    value?.rawPrimaryScale,
    value?.rawSecondaryScale,
  ].some((scale) => scale !== undefined);
}

/** Devolve a string quando não é vazia; caso contrário, `null`. */
function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** `__other__` é a única opção que vai como string sem ser um UID; as demais sem UID viram `null`. */
function wireOptionUid(
  option: string,
  uids: readonly (string | null | undefined)[],
  index: number,
): string | null {
  return option === OTHER_OPTION_VALUE ? OTHER_OPTION_VALUE : (uids[index] ?? null);
}

/** Converte a opção única reconciliada nos campos enviados à API, mantendo `__other__` como UID. */
function toWireSingle(reconciled: ReconciledOptions): Partial<MutableResponse> {
  if (reconciled.selectedOption === undefined) {
    return {};
  }
  const selectedOptionUid =
    reconciled.selectedOption === OTHER_OPTION_VALUE
      ? OTHER_OPTION_VALUE
      : reconciled.selectedOptionUid;
  return {
    selectedOption: reconciled.selectedOption,
    ...(selectedOptionUid !== undefined ? { selectedOptionUid } : {}),
  };
}

/** Converte as opções múltiplas reconciliadas nos campos enviados à API, com um UID por opção. */
function toWireMultiple(reconciled: ReconciledOptions): Partial<MutableResponse> {
  const options = reconciled.selectedOptions;
  if (!options || options.length === 0) {
    return {};
  }
  const uids = reconciled.selectedOptionUids ?? [];
  return {
    selectedOptions: options,
    selectedOptionUids: options.map((option, index) => wireOptionUid(option, uids, index)),
  };
}

/**
 * Leitura, escrita e comparação do payload de respostas (`answersJson`) trocado com a API.
 *
 * - Leitura (`parse`): aceita v1 (mapa plano pelo ID legado), v2 (strings) e v3 (números), por UID ou pelo ID legado;
 *   devolve sempre o mapa interno, chaveado pelo ID legado e com enumeradores.
 * - Escrita (`serialize`): gera o v3 numérico chaveado por `questionUid`.
 * - Comparação (`canonicalize`): forma estável, sem campos de UID derivados.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistAnswersPayloadService {
  private readonly resolver = inject(AnswerKeyResolver);
  private readonly catalog = inject(ChecklistCatalogService);

  /**
   * Lê o JSON de respostas. JSON inválido ou fora de forma devolve `{}`; chaves desconhecidas do
   * catálogo são descartadas; na divergência entre UID e ID legado, o UID prevalece. Sem catálogo
   * carregado nada pode ser resolvido, então entradas por ID legado passam como vieram.
   */
  parse(rawJson: string | null | undefined): Record<string, ItemResponseValue> {
    return this.parseObject(this.deserialize(rawJson));
  }

  /** Desserializa o JSON; ausente, vazio ou inválido devolve `undefined` (a leitura vira `{}`). */
  private deserialize(rawJson: string | null | undefined): unknown {
    if (typeof rawJson !== 'string' || rawJson.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(rawJson);
    } catch {
      return undefined;
    }
  }

  /**
   * Mesma leitura de `parse`, resolvendo as chaves pelo catálogo informado e não pelo ativo. Para dados de outra
   * edição (link compartilhado) sem trocar a edição ativa do usuário.
   */
  parseForSchema(
    rawJson: string | null | undefined,
    schema: ChecklistSchema,
  ): Record<string, ItemResponseValue> {
    return this.parseWithContext(this.deserialize(rawJson), {
      lookup: new SchemaKeyLookup(schema),
      hasCatalog: true,
    });
  }

  /**
   * Mesma leitura de `parse`, para um valor já desserializado (snapshot local, v1, v2 ou v3).
   * Valor fora de forma devolve `{}`.
   */
  parseObject(parsed: unknown): Record<string, ItemResponseValue> {
    return this.parseWithContext(parsed, this.activeContext());
  }

  /** Contexto do catálogo ativo. */
  private activeContext(): ParseContext {
    return { lookup: this.resolver, hasCatalog: this.catalog.current() !== null };
  }

  /** Lê o valor desserializado com o contexto informado. */
  private parseWithContext(
    parsed: unknown,
    context: ParseContext,
  ): Record<string, ItemResponseValue> {
    if (!isPlainObject(parsed)) {
      return {};
    }

    const entries = this.extractEntries(parsed);
    const result: Record<string, ItemResponseValue> = {};
    const retired: { targetId: string; raw: Record<string, unknown> }[] = [];
    for (const [key, rawEntry] of Object.entries(entries)) {
      if (!isPlainObject(rawEntry)) {
        continue;
      }
      const merged = this.findMergedQuestion(key, rawEntry, context.lookup);
      if (merged) {
        retired.push({ targetId: merged.targetId, raw: rawEntry });
        continue;
      }
      const resolved = this.parseEntry(key, rawEntry, context);
      if (resolved) {
        result[resolved.legacyId] = resolved.value;
      }
    }
    this.applyRetiredEntries(result, retired, context);
    return result;
  }

  /**
   * Lê as entradas de perguntas aposentadas como se fossem da que permanece, só quando esta não tem escala em nenhum
   * papel. A entrada vale inteira: papéis das duas nunca são misturados.
   */
  private applyRetiredEntries(
    result: Record<string, ItemResponseValue>,
    retired: readonly { targetId: string; raw: Record<string, unknown> }[],
    context: ParseContext,
  ): void {
    for (const { targetId, raw } of retired) {
      if (hasScale(result[targetId])) {
        continue;
      }
      const resolved = this.parseEntry(
        targetId,
        {
          ...raw,
          questionUid: context.lookup.itemByKey(targetId)?.questionUid,
          legacyId: targetId,
        },
        context,
      );
      if (resolved) {
        result[resolved.legacyId] = resolved.value;
      }
    }
  }

  /**
   * Reconhece a entrada de uma pergunta aposentada pelo `questionUid` interno, pelo `legacyId` e pela chave, nesta
   * ordem; o primeiro que ainda existe no catálogo encerra a busca.
   */
  private findMergedQuestion(
    key: string,
    raw: Record<string, unknown>,
    lookup: AnswerKeyLookup,
  ): MergedQuestion | null {
    for (const candidate of [raw['questionUid'], raw['legacyId'], key]) {
      const text = nonEmptyString(candidate);
      if (text === null) {
        continue;
      }
      const merged = MERGED_QUESTIONS.find(
        (question) => question.retiredUid === text || question.retiredId === text,
      );
      if (merged) {
        return merged;
      }
      if (lookup.itemByKey(text)) {
        return null;
      }
    }
    return null;
  }

  /**
   * Indica se o JSON armazenado guarda respostas da pessoa, sem depender do catálogo. Vazio e só pré-preenchimento não
   * contam; JSON ilegível ou fora de forma conta, porque não dá para afirmar que está vazio.
   */
  hasStoredUserAnswers(rawJson: string | null | undefined): boolean {
    if (!rawJson) {
      return false;
    }
    const parsed = this.deserialize(rawJson);
    if (!isPlainObject(parsed)) {
      return true;
    }
    return Object.values(this.extractEntries(parsed)).some(
      (entry) =>
        isPlainObject(entry) &&
        Object.keys(entry).some((key) => !STORED_META_KEYS.has(key)) &&
        sanitizeResponseFields(entry).reviewStatus !== ChecklistReviewStatusType.Prefilled,
    );
  }

  /**
   * Gera o payload v3 (numérico, chaveado por `questionUid`) na ordem do catálogo. Entradas sem UID resolvível
   * são omitidas: nenhum UID é inventado. `__other__` vai como string em `selectedOptionUids`.
   */
  serialize(answers: Readonly<Record<string, ItemResponseValue>>): string {
    const schema = this.catalog.current();
    const payloadAnswers: Record<string, ItemResponseValue> = {};

    for (const group of schema?.groups ?? []) {
      for (const item of group.items) {
        const answer = Object.hasOwn(answers, item.id) ? answers[item.id] : undefined;
        const entry = answer ? this.buildWireEntry(item, answer) : null;
        if (entry) {
          payloadAnswers[item.questionUid] = entry;
        }
      }
    }

    const payload: ChecklistAnswersPayload = {
      formatVersion: ANSWERS_PAYLOAD_FORMAT_VERSION,
      answers: payloadAnswers,
    };
    return JSON.stringify(payload);
  }

  /**
   * Acrescenta o modo de preenchimento à raiz de um payload v3. Outros formatos (v1 de contingência) saem como vieram.
   */
  withViewMode(json: string, preference: ChecklistViewModePreference): string {
    const payload = this.deserialize(json);
    if (!isPlainObject(payload) || payload['formatVersion'] !== ANSWERS_PAYLOAD_FORMAT_VERSION) {
      return json;
    }
    return JSON.stringify({
      ...payload,
      viewMode: toViewModeType(preference.mode),
      viewModeUpdatedAt: preference.updatedAt,
    });
  }

  /** Lê o modo de preenchimento da raiz do payload v2/v3; `null` se o par estiver incompleto ou inválido. */
  readViewMode(json: string | null | undefined): ChecklistViewModePreference | null {
    const payload = this.deserialize(json);
    if (!isPlainObject(payload) || typeof payload['formatVersion'] !== 'number') {
      return null;
    }
    const mode = fromViewModeType(payload['viewMode']);
    const updatedAt = payload['viewModeUpdatedAt'];
    return mode !== null && typeof updatedAt === 'string' && toTimestamp(updatedAt) !== null
      ? { mode, updatedAt }
      : null;
  }

  /**
   * Forma estável para comparar respostas locais e remotas: chaves em ordem alfabética do ID legado,
   * campos em ordem fixa e sem os campos de UID derivados.
   */
  canonicalize(
    answers: Readonly<Record<string, ItemResponseValue>>,
  ): Record<string, ItemResponseValue> {
    const byLegacyId = new Map<string, ItemResponseValue>();
    for (const [key, value] of Object.entries(answers)) {
      const legacyId = this.resolver.toLegacyId(key) ?? key;
      byLegacyId.set(legacyId, value);
    }

    const result: Record<string, ItemResponseValue> = {};
    for (const legacyId of [...byLegacyId.keys()].sort((left, right) =>
      left.localeCompare(right),
    )) {
      const sanitized = sanitizeResponseFields(
        (byLegacyId.get(legacyId) ?? {}) as Record<string, unknown>,
      );
      const entry = this.toCanonicalEntry(sanitized);
      if (Object.keys(entry).length > 0) {
        result[legacyId] = entry;
      }
    }
    return result;
  }

  /** Extrai o mapa de respostas do envelope v2/v3 (`formatVersion` + `answers`) ou usa o objeto como mapa v1. */
  private extractEntries(parsed: Record<string, unknown>): Record<string, unknown> {
    const wrapped = parsed['answers'];
    if (typeof parsed['formatVersion'] === 'number' && isPlainObject(wrapped)) {
      return wrapped;
    }
    return parsed;
  }

  /** Interpreta uma entrada: resolve o item no catálogo, reconcilia as opções e sanitiza os campos. */
  private parseEntry(
    key: string,
    raw: Record<string, unknown>,
    context: ParseContext,
  ): { legacyId: string; value: ItemResponseValue } | null {
    const item = this.resolveItem(key, raw, context.lookup);
    if (!item) {
      return this.parseWithoutCatalog(key, raw, context.hasCatalog);
    }

    const reconciled = this.reconcileOptions(item, raw, context.lookup);
    const rawWithoutOptions = Object.fromEntries(
      Object.entries(raw).filter(([field]) => !OPTION_KEYS.has(field)),
    );
    if (item.options && !item.allowOtherOption) {
      delete rawWithoutOptions['otherText'];
    }
    const value = sanitizeResponseFields({
      ...rawWithoutOptions,
      ...reconciled,
      questionUid: item.questionUid,
      legacyId: item.id,
    });
    // Só havia opção que não existe mais: a pergunta volta a ficar sem resposta.
    const lostAllOptions =
      Object.keys(raw).some((field) => OPTION_KEYS.has(field)) &&
      Object.keys(value).every((field) => STORED_META_KEYS.has(field));
    if (lostAllOptions) {
      return null;
    }
    return {
      legacyId: item.id,
      value: clampOtherText(
        convertSingleChoiceAnswer(convertLegacyScaleAnswer(value, item), item),
        item,
      ),
    };
  }

  /** Sem catálogo não há como validar: só entradas já chaveadas por ID legado são aproveitadas. */
  private parseWithoutCatalog(
    key: string,
    raw: Record<string, unknown>,
    hasCatalog: boolean,
  ): { legacyId: string; value: ItemResponseValue } | null {
    if (hasCatalog) {
      return null;
    }
    const legacyId = nonEmptyString(raw['legacyId']) ?? key;
    if (legacyId.startsWith(QUESTION_UID_PREFIX)) {
      return null;
    }
    return { legacyId, value: clampOtherText(sanitizeResponseFields(raw), null) };
  }

  /** UID prevalece sobre o ID legado quando os dois divergem. */
  private resolveItem(
    key: string,
    raw: Record<string, unknown>,
    lookup: AnswerKeyLookup,
  ): ItemDefinition | null {
    const candidates = [raw['questionUid'], raw['legacyId'], key];
    for (const candidate of candidates) {
      const text = nonEmptyString(candidate);
      const item = text ? lookup.itemByKey(text) : null;
      if (item) {
        return item;
      }
    }
    return null;
  }

  /** Reconcilia opção única e múltiplas entre UID e ID legado, descartando opções que não resolvem. */
  private reconcileOptions(
    item: ItemDefinition,
    raw: Record<string, unknown>,
    lookup: AnswerKeyLookup,
  ): ReconciledOptions {
    const result: ReconciledOptions = {};

    const single = this.reconcilePair(
      item,
      raw['selectedOptionUid'],
      raw['selectedOption'],
      lookup,
    );
    if (single) {
      result.selectedOption = single.legacyId;
      if (single.uid !== null) {
        result.selectedOptionUid = single.uid;
      }
    }

    const uids = Array.isArray(raw['selectedOptionUids']) ? raw['selectedOptionUids'] : undefined;
    const legacyIds = Array.isArray(raw['selectedOptions']) ? raw['selectedOptions'] : undefined;
    if (uids || legacyIds) {
      const length = Math.max(uids?.length ?? 0, legacyIds?.length ?? 0);
      const pairs = Array.from({ length }, (_, index) =>
        this.reconcilePair(item, uids?.[index], legacyIds?.[index], lookup),
      );
      const valid = pairs.filter(
        (pair): pair is { legacyId: string; uid: string | null } => !!pair,
      );
      result.selectedOptions = valid.map((pair) => pair.legacyId);
      result.selectedOptionUids = valid.map((pair) => pair.uid);
    }
    return result;
  }

  /** Resolve uma opção pelo UID (prevalece) ou pelo ID legado; `__other__` não tem UID. Opção inexistente devolve `null`. */
  private reconcilePair(
    item: ItemDefinition,
    rawUid: unknown,
    rawLegacy: unknown,
    lookup: AnswerKeyLookup,
  ): { legacyId: string; uid: string | null } | null {
    const uid = nonEmptyString(rawUid);
    const legacy = nonEmptyString(rawLegacy);

    const other = item.allowOtherOption ? { legacyId: OTHER_OPTION_VALUE, uid: null } : null;
    if (uid !== null && canonicalOption(uid) === OTHER_OPTION_VALUE) {
      return other;
    }
    const legacyFromUid = uid === null ? null : lookup.optionLegacyId(item.questionUid, uid);
    if (legacyFromUid !== null) {
      return { legacyId: legacyFromUid, uid };
    }
    if (legacy === null) {
      return null;
    }
    const canonical = canonicalOption(legacy);
    if (canonical === OTHER_OPTION_VALUE) {
      return other;
    }
    // Opção que não existe mais no catálogo é descartada.
    const legacyFromId = lookup.optionLegacyId(item.questionUid, canonical);
    return legacyFromId === null
      ? null
      : { legacyId: legacyFromId, uid: lookup.optionUid(item.questionUid, canonical) };
  }

  /** Monta a entrada v3 de um item para a API; devolve `null` quando não sobra conteúdo a enviar. */
  private buildWireEntry(
    item: ItemDefinition,
    answer: ItemResponseValue,
  ): ItemResponseValue | null {
    const sanitized = sanitizeResponseFields(answer as Record<string, unknown>);
    const reconciled = this.reconcileOptions(
      item,
      sanitized as Record<string, unknown>,
      this.resolver,
    );

    const entry: MutableResponse = {};
    this.assignDefined(entry, 'primaryScale', sanitized.primaryScale);
    this.assignDefined(entry, 'secondaryScale', sanitized.secondaryScale);

    Object.assign(entry, toWireSingle(reconciled), toWireMultiple(reconciled));

    this.assignDefined(entry, 'otherText', sanitized.otherText);
    this.assignDefined(entry, 'customText', sanitized.customText);
    // A API recusa `optOut` em pergunta de escala.
    if (item.type !== ChecklistQuestionType.ScaleMatrix) {
      this.assignDefined(entry, 'optOut', sanitized.optOut);
    }
    this.assignDefined(entry, 'origin', sanitized.origin);
    this.assignDefined(entry, 'reviewStatus', sanitized.reviewStatus);

    if (Object.keys(entry).length === 0) {
      return null;
    }
    return {
      questionUid: item.questionUid,
      legacyId: item.id,
      ...this.dropUnresolvedOptions(entry),
    };
  }

  /** Remove as opções múltiplas sem UID resolvido; sem nenhuma restante, retira os dois campos. */
  private dropUnresolvedOptions(entry: MutableResponse): MutableResponse {
    if (!entry.selectedOptions || !entry.selectedOptionUids) {
      return entry;
    }
    const keep = entry.selectedOptionUids.map((uid) => uid !== null && uid !== undefined);
    const options = entry.selectedOptions.filter((_, index) => keep[index]);
    const uids = entry.selectedOptionUids.filter((_, index) => keep[index]);
    if (options.length === 0) {
      delete entry.selectedOptions;
      delete entry.selectedOptionUids;
    } else {
      entry.selectedOptions = options;
      entry.selectedOptionUids = uids;
    }
    return entry;
  }

  /** Atribui o campo só quando o valor está definido. */
  private assignDefined<K extends keyof ItemResponseValue>(
    target: MutableResponse,
    field: K,
    value: ItemResponseValue[K] | undefined,
  ): void {
    if (value !== undefined) {
      target[field] = value;
    }
  }

  /** Monta a entrada canônica para comparação: campos em ordem fixa e sem UIDs derivados. */
  private toCanonicalEntry(sanitized: ItemResponseValue): ItemResponseValue {
    const entry: MutableResponse = {};
    this.assignDefined(entry, 'primaryScale', sanitized.primaryScale);
    this.assignDefined(entry, 'secondaryScale', sanitized.secondaryScale);
    this.assignDefined(entry, 'selectedOption', sanitized.selectedOption);
    this.assignDefined(entry, 'selectedOptions', sanitized.selectedOptions);
    this.assignDefined(entry, 'otherText', sanitized.otherText);
    this.assignDefined(entry, 'customText', sanitized.customText);
    this.assignDefined(entry, 'optOut', sanitized.optOut);
    // Origem ausente é a base (a API a grava assim), então a base não distingue conteúdos. `reviewStatus` ausente tem
    // sentido próprio (resposta da pessoa) e é comparado como está.
    if (sanitized.origin !== ChecklistItemOriginType.Base) {
      this.assignDefined(entry, 'origin', sanitized.origin);
    }
    this.assignDefined(entry, 'reviewStatus', sanitized.reviewStatus);
    return entry;
  }
}
