import { inject, Injectable, signal } from '@angular/core';
import { catchError, firstValueFrom, map, Observable, shareReplay, tap, throwError } from 'rxjs';
import {
  buildCatalogRequestForVersion,
  resolveCatalogPath,
  resolveVersionType,
} from '../utils/checklist-version.helper';
import { projectSimplifiedCatalog } from '../utils/simplified-catalog.helper';
import {
  RawChecklistCatalog,
  RawChoiceOptionDefinition,
  RawEnumValue,
  RawGroupDefinition,
  RawIcons,
  RawItemDefinition,
  RawScaleOption,
} from '../models/checklist-catalog.raw.model';
import {
  ChecklistItemOriginType,
  ChecklistOrderGroupType,
  ChecklistParticipantRoleType,
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistVersionType,
  parseOrigin,
  parseParticipantRole,
  parseQuestionType,
  parseRolePair,
  parseScaleLevel,
} from '../models/enums';
import { ChecklistIcons, isChecklistIconName } from '../models/checklist-icon.model';
import {
  ChecklistSchema,
  ChoiceOptionDefinition,
  GroupDefinition,
  ItemDefinition,
  ScaleOption,
} from '../models/checklist-schema.model';
import {
  CHECKLIST_CATALOG_ADAPTERS,
  CHECKLIST_CATALOG_DEFAULT_REQUEST,
  ChecklistCatalogAdapter,
  ChecklistCatalogRequest,
} from '../repositories/catalog-adapters/catalog-adapter.contract';

/** Versões de schema aceitas na leitura do catálogo. */
const SUPPORTED_SCHEMA_VERSIONS: ReadonlySet<string> = new Set([
  '1.0.0',
  '1.1.0',
  '2.0',
  '3.0',
  '3.1',
]);
/** Origem usada como alternativa quando a origem pedida falha. */
const FALLBACK_SOURCE = 'static' as const;
/** Origem atribuída a grupos e perguntas que não informam uma (ou informam uma não mapeada). */
const DEFAULT_ORIGIN = ChecklistItemOriginType.Base;
/** Versão atribuída ao catálogo sem `versionType` na raiz (catálogo 3.0 em cache ou de terceiros): Mínima. */
const DEFAULT_VERSION_TYPE = ChecklistVersionType.Minimal;
/** Par de papéis atribuído a grupos cujo `rolePairId` não é mapeado. */
const DEFAULT_ROLE_PAIR = ChecklistRolePairType.General;

/** Corpo de um UUID v4, compartilhado pelos padrões de UID. */
const UID_BODY = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
/** Formato esperado do `groupUid`. */
const GROUP_UID_PATTERN = new RegExp(`^group_${UID_BODY}$`);
/** Formato esperado do `questionUid`. */
const QUESTION_UID_PATTERN = new RegExp(`^question_${UID_BODY}$`);
/** Formato esperado do `optionUid`. */
const OPTION_UID_PATTERN = new RegExp(`^option_${UID_BODY}$`);

/** Conjuntos de UIDs e IDs já vistos durante a normalização, para detectar duplicidades. */
interface UidRegistry {
  readonly groups: Set<string>;
  readonly questions: Set<string>;
  readonly options: Set<string>;
  readonly groupIds: Set<string>;
  readonly questionIds: Set<string>;
}

/** Lança erro de catálogo inválido com a mensagem informada. */
function fail(message: string): never {
  throw new Error(`Invalid checklist catalog: ${message}`);
}

/** Indica se o valor é um objeto literal (não nulo e não array). */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Congela o valor e seus filhos recursivamente para tornar o schema imutável. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child);
    }
  }
  return value;
}

/** Cópia rasa de `source` sem as chaves informadas; o original não é alterado. */
function omit<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Omit<T, K> {
  const copy: { -readonly [P in keyof T]?: T[P] } = { ...source };
  for (const key of keys) {
    delete copy[key];
  }
  return copy as Omit<T, K>;
}

/**
 * Converte as escalas cruas (string legada 2.0 ou número 3.0) em `ScaleOption` com `ChecklistScaleLevelType`,
 * copiando-as para que o schema normalizado não compartilhe referências com o catálogo cru.
 * Escala não mapeada ou com `id` diferente de `value` invalida o catálogo; o 0 é válido.
 */
function normalizeScales(scales: readonly RawScaleOption[]): ScaleOption[] {
  return scales.map((scale) => {
    const id = parseScaleLevel(scale.id);
    const value = scale.value === undefined ? id : parseScaleLevel(scale.value);
    if (id === null || value === null) {
      return fail('a scale id or value is not a mapped scale level.');
    }
    if (id !== value) {
      return fail(`scale id ${id} and value ${value} must be the same scale level.`);
    }
    const rest = omit(scale, ['value'] as const);
    return { ...rest, id, ...(scale.value !== undefined ? { value } : {}) };
  });
}

/** Converte uma lista crua de papéis de participante, descartando os não mapeados. */
function normalizeParticipantRoles(
  roles: readonly RawEnumValue[] | undefined,
): ChecklistParticipantRoleType[] | undefined {
  if (roles === undefined) {
    return undefined;
  }
  return roles
    .map((role) => parseParticipantRole(role))
    .filter((role): role is ChecklistParticipantRoleType => role !== null);
}

/** Converte o par de papéis cru; não mapeado ou ausente devolve `undefined`. */
function normalizeRolePair(raw: RawEnumValue | undefined): ChecklistRolePairType | undefined {
  return parseRolePair(raw) ?? undefined;
}

/** Registra o valor no conjunto e falha se já existir. */
function registerUnique(set: Set<string>, value: string, label: string): void {
  if (set.has(value)) {
    fail(`duplicate ${label} "${value}".`);
  }
  set.add(value);
}

/** Garante que o UID existe e segue o padrão esperado; falha caso contrário. */
function assertUid(value: string | undefined, pattern: RegExp, label: string, id: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    fail(`${label} is required for "${id}".`);
  }
  if (!pattern.test(value)) {
    fail(`${label} of "${id}" does not match the expected UID format.`);
  }
  return value;
}

/** Garante que as ordens são numéricas e únicas dentro do mesmo pai. */
function assertUniqueOrders(orders: readonly number[], parentLabel: string): void {
  const seen = new Set<number>();
  for (const order of orders) {
    if (!Number.isFinite(order)) {
      fail(`non-numeric order under ${parentLabel}.`);
    }
    if (seen.has(order)) {
      fail(`duplicate order ${order} under ${parentLabel}.`);
    }
    seen.add(order);
  }
}

/** Devolve uma cópia ordenada por `order`. */
function sortByOrder<T extends { readonly order: number }>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => a.order - b.order);
}

/** Valida a forma mínima do catálogo cru: objeto, `schemaVersion` suportado, `scales` e `groups`. */
function assertShape(payload: unknown): asserts payload is RawChecklistCatalog {
  if (!isRecord(payload)) {
    fail('expected a JSON object.');
  }
  const schemaVersion = payload['schemaVersion'];
  if (typeof schemaVersion !== 'string' || schemaVersion.trim().length === 0) {
    fail('missing or invalid "schemaVersion".');
  }
  if (!SUPPORTED_SCHEMA_VERSIONS.has(schemaVersion)) {
    fail(`unsupported schemaVersion "${schemaVersion}".`);
  }
  if (!Array.isArray(payload['scales'])) {
    fail('missing or invalid "scales" array.');
  }
  if (!Array.isArray(payload['groups'])) {
    fail('missing or invalid "groups" array.');
  }
}

/** Normaliza uma opção: exige `optionUid` válido e único, confere a pergunta pai e aplica os padrões. */
function normalizeOption(
  raw: RawChoiceOptionDefinition,
  position: number,
  question: { readonly id: string; readonly questionUid: string },
  registry: UidRegistry,
): ChoiceOptionDefinition {
  if (typeof raw === 'string') {
    // Opção em string não carrega optionUid, e UID nunca é gerado em runtime.
    return fail(
      `option "${raw}" of "${question.id}" is a plain string and its optionUid cannot be resolved.`,
    );
  }

  const optionUid = assertUid(raw.optionUid, OPTION_UID_PATTERN, 'optionUid', raw.id);
  registerUnique(registry.options, optionUid, 'optionUid');

  const questionUid = raw.questionUid ?? question.questionUid;
  if (questionUid !== question.questionUid) {
    fail(`option "${raw.id}" points to a different question than its parent "${question.id}".`);
  }

  return {
    ...raw,
    optionUid,
    questionUid,
    languageStringKey: raw.languageStringKey ?? raw.id,
    value: raw.value ?? raw.id,
    order: raw.order ?? position + 1,
  };
}

/** Normaliza uma pergunta: valida UID, unicidade e grupo pai, aplica padrões e normaliza as opções. */
function normalizeItem(
  raw: RawItemDefinition,
  position: number,
  group: { readonly id: string; readonly groupUid: string },
  registry: UidRegistry,
): ItemDefinition {
  const questionUid = assertUid(raw.questionUid, QUESTION_UID_PATTERN, 'questionUid', raw.id);
  registerUnique(registry.questions, questionUid, 'questionUid');
  registerUnique(registry.questionIds, raw.id, 'question id');

  const groupUid = raw.groupUid ?? group.groupUid;
  if (groupUid !== group.groupUid) {
    fail(`question "${raw.id}" points to a different group than its parent "${group.id}".`);
  }

  const type = parseQuestionType(raw.type);
  if (type === null) {
    fail(`question "${raw.id}" has an unmapped type.`);
  }

  const {
    options: rawOptions,
    scales,
    rolePairId: rawRolePairId,
    participantRoles: rawParticipantRoles,
    icons: rawIcons,
    ...rest
  } = raw;
  const icons = normalizeIcons(rawIcons);
  const rolePairId = normalizeRolePair(rawRolePairId);
  const participantRoles = normalizeParticipantRoles(rawParticipantRoles);
  const normalized: ItemDefinition = {
    ...rest,
    type,
    ...(rolePairId !== undefined ? { rolePairId } : {}),
    ...(icons ? { icons } : {}),
    ...(participantRoles ? { participantRoles } : {}),
    questionUid,
    groupUid,
    groupId: raw.groupId ?? group.id,
    languageStringKey: raw.languageStringKey ?? raw.id,
    order: raw.order ?? position + 1,
    origin: parseOrigin(raw.origin) ?? DEFAULT_ORIGIN,
    profileEligible: raw.profileEligible ?? false,
    ...(scales ? { scales: normalizeScales(scales) } : {}),
  };

  if (!rawOptions) {
    return normalized;
  }

  const options = rawOptions.map((option, index) =>
    normalizeOption(option, index, { id: raw.id, questionUid }, registry),
  );
  assertUniqueOrders(
    options.map((option) => option.order),
    `question "${raw.id}" options`,
  );
  return { ...normalized, options: sortByOrder(options) };
}

/** Lê o grupo de ordenação; ausente ou não mapeado, deduz das perguntas: com alguma escala é `ScaleChoice`. */
function normalizeOrderGroup(
  raw: RawEnumValue | undefined,
  items: readonly ItemDefinition[],
): ChecklistOrderGroupType {
  if (
    raw === ChecklistOrderGroupType.MultipleChoice ||
    raw === ChecklistOrderGroupType.ScaleChoice
  ) {
    return raw;
  }
  return items.some((item) => item.type === ChecklistQuestionType.ScaleMatrix)
    ? ChecklistOrderGroupType.ScaleChoice
    : ChecklistOrderGroupType.MultipleChoice;
}

/** Lê os ícones do grupo ou da pergunta, ignorando nomes desconhecidos; sem nenhum válido devolve `undefined`. */
function normalizeIcons(raw: RawIcons | null | undefined): ChecklistIcons | undefined {
  const primary = isChecklistIconName(raw?.primary) ? raw.primary : undefined;
  const secondary = isChecklistIconName(raw?.secondary) ? raw.secondary : undefined;
  return primary || secondary
    ? { ...(primary ? { primary } : {}), ...(secondary ? { secondary } : {}) }
    : undefined;
}

/** Normaliza um grupo: valida UID e unicidade, normaliza as perguntas e as ordena. */
function normalizeGroup(raw: RawGroupDefinition, registry: UidRegistry): GroupDefinition {
  const groupUid = assertUid(raw.groupUid, GROUP_UID_PATTERN, 'groupUid', raw.id);
  registerUnique(registry.groups, groupUid, 'groupUid');
  registerUnique(registry.groupIds, raw.id, 'group id');

  const items = raw.items.map((item, index) =>
    normalizeItem(item, index, { id: raw.id, groupUid }, registry),
  );
  assertUniqueOrders(
    items.map((item) => item.order),
    `group "${raw.id}" questions`,
  );

  const { participantRoles: rawParticipantRoles, icons: rawIcons, ...groupRest } = raw;
  const icons = normalizeIcons(rawIcons);
  const participantRoles = normalizeParticipantRoles(rawParticipantRoles);
  return {
    ...groupRest,
    groupUid,
    languageStringKey: raw.languageStringKey ?? raw.id,
    origin: parseOrigin(raw.origin) ?? DEFAULT_ORIGIN,
    orderGroup: normalizeOrderGroup(raw.orderGroup, items),
    ...(icons ? { icons } : {}),
    rolePairId: normalizeRolePair(raw.rolePairId) ?? DEFAULT_ROLE_PAIR,
    ...(participantRoles ? { participantRoles } : {}),
    items: sortByOrder(items),
  };
}

/**
 * Normaliza um catálogo cru para o modelo oficial: valida UIDs, unicidade, pais e `order`,
 * e ordena grupos, perguntas e opções. Nunca gera UID; lança erro se faltar algum.
 */
export function normalizeChecklistCatalog(payload: unknown): ChecklistSchema {
  assertShape(payload);

  const registry: UidRegistry = {
    groups: new Set(),
    questions: new Set(),
    options: new Set(),
    groupIds: new Set(),
    questionIds: new Set(),
  };

  const groups = payload.groups.map((group) => normalizeGroup(group, registry));
  assertUniqueOrders(
    groups.map((group) => group.order),
    'the catalog groups',
  );

  const { scaleSets, participantRoles: rawRoles, ...rest } = payload;
  const participantRoles = normalizeParticipantRoles(rawRoles);
  const schema: ChecklistSchema = {
    ...rest,
    versionType: resolveVersionType(payload.versionType) ?? DEFAULT_VERSION_TYPE,
    ...(participantRoles ? { participantRoles } : {}),
    scales: normalizeScales(payload.scales),
    ...(scaleSets
      ? {
          scaleSets: Object.fromEntries(
            Object.entries(scaleSets).map(([key, scales]) => [key, normalizeScales(scales)]),
          ),
        }
      : {}),
    groups: sortByOrder(groups),
  };
  return schema;
}

/** Mapas `id`/UID para `languageStringKey` (primeira ocorrência vence, como a busca linear anterior). */
export interface ChecklistKeyIndex {
  readonly groups: ReadonlyMap<string, string>;
  readonly items: ReadonlyMap<string, string>;
  readonly options: ReadonlyMap<string, string>;
}

/** Associa o valor às chaves informadas sem sobrescrever as já existentes. */
function setIfAbsent(
  map: Map<string, string>,
  keys: readonly (string | undefined)[],
  value: string,
) {
  for (const key of keys) {
    if (key !== undefined && !map.has(key)) {
      map.set(key, value);
    }
  }
}

/** Constrói o índice de `languageStringKey` por ID e UID de grupos, perguntas e opções. */
function buildKeyIndex(schema: ChecklistSchema): ChecklistKeyIndex {
  const groups = new Map<string, string>();
  const items = new Map<string, string>();
  const options = new Map<string, string>();
  for (const group of schema.groups) {
    setIfAbsent(groups, [group.id, group.groupUid], group.languageStringKey ?? group.id);
    for (const item of group.items) {
      setIfAbsent(items, [item.id, item.questionUid], item.languageStringKey);
      for (const option of item.options ?? []) {
        setIfAbsent(options, [option.id, option.optionUid], option.languageStringKey);
      }
    }
  }
  return { groups, items, options };
}

/**
 * Orquestrador do catálogo do checklist: escolhe o adapter pela origem, normaliza, valida, ordena,
 * faz cache por origem e versão e devolve o schema imutável.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistCatalogService {
  /** Adapters de origem registrados; vazio quando nenhum é fornecido. */
  private readonly adapters: readonly ChecklistCatalogAdapter[] =
    inject(CHECKLIST_CATALOG_ADAPTERS, { optional: true }) ?? [];
  /** Origem e versão usadas quando `load` é chamado sem argumentos. */
  private readonly defaultRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  /** Requisições em cache por origem, versão, referência e versão do checklist. */
  private readonly cache = new Map<string, Observable<ChecklistSchema>>();
  /** Catálogo da edição ativa; muda só por `activate` e por um `load` da própria edição ativa. */
  private readonly currentSignal = signal<ChecklistSchema | null>(null);
  /** Edição ativa; `Minimal` até `activate` informar outra (`?? Minimal`, nunca checagem falsy). */
  private activeVersionType: ChecklistVersionType = DEFAULT_VERSION_TYPE;
  /** Último catálogo carregado de cada edição, base do `activate`. */
  private readonly loadedByVersionType = new Map<ChecklistVersionType, ChecklistSchema>();

  /** Catálogo da edição ativa (base do `AnswerKeyResolver`, do `serialize`/`parse` e do `SchemaTranslatePipe`). */
  readonly current = this.currentSignal.asReadonly();

  /** Índices de chaves por catálogo, para construir cada um uma única vez. */
  private readonly keyIndexes = new WeakMap<ChecklistSchema, ChecklistKeyIndex>();

  /**
   * Índice `id`/UID para `languageStringKey` do catálogo ativo, construído uma vez por catálogo.
   * Sem catálogo carregado devolve `null`.
   */
  keyIndex(): ChecklistKeyIndex | null {
    const schema = this.currentSignal();
    if (!schema) {
      return null;
    }
    let index = this.keyIndexes.get(schema);
    if (!index) {
      index = buildKeyIndex(schema);
      this.keyIndexes.set(schema, index);
    }
    return index;
  }

  /**
   * Torna ativa a edição informada: `current` e `keyIndex` passam a refletir o catálogo dela. Se a edição ainda não foi
   * carregada, `current` fica `null` (o chamador deve carregar antes), salvo se o `current` já for dessa edição.
   */
  activate(versionType: ChecklistVersionType): void {
    this.activeVersionType = versionType;
    const loaded = this.loadedByVersionType.get(versionType);
    if (loaded) {
      this.currentSignal.set(loaded);
      return;
    }
    const current = this.currentSignal();
    if (current !== null && (current.versionType ?? DEFAULT_VERSION_TYPE) !== versionType) {
      this.currentSignal.set(null);
    }
  }

  /** Indica se a edição já é a ativa e o `current` é o catálogo dela (nada a carregar), ou se ela não tem catálogo. */
  isEditionReady(versionType: ChecklistVersionType): boolean {
    if (resolveCatalogPath(versionType) === null) {
      return true;
    }
    const current = this.currentSignal();
    return (
      this.activeVersionType === versionType &&
      current !== null &&
      (current.versionType ?? DEFAULT_VERSION_TYPE) === versionType
    );
  }

  /**
   * Carrega (cache) o catálogo da edição pelo request padrão e a ativa. Edição sem arquivo de catálogo
   * (custom/desconhecida) não carrega nada e mantém o catálogo atual. Falha de carga é propagada, exceto na Mínima,
   * que segue sem catálogo (parse legado por ID).
   */
  async ensureEditionActive(versionType: ChecklistVersionType): Promise<void> {
    if (resolveCatalogPath(versionType) === null) {
      return;
    }
    if (this.isEditionReady(versionType)) {
      return; // a edição já está ativa e carregada
    }
    try {
      await firstValueFrom(
        this.load(buildCatalogRequestForVersion(this.defaultRequest, versionType)),
      );
    } catch (error) {
      if (versionType !== DEFAULT_VERSION_TYPE) {
        throw error; // Completa sem catálogo: não parsear (as respostas só dela se perderiam)
      }
      this.activate(versionType); // zera o current de outra edição: parse legado por ID, sem catálogo errado
      return;
    }
    this.activate(versionType);
  }

  /**
   * Carrega o catálogo da origem pedida (ou do request padrão), reaproveitando o cache. Só troca o `current`
   * quando a edição carregada é a ativa; carregar outra edição devolve o schema sem alterar o `current`.
   */
  load(request: ChecklistCatalogRequest = this.defaultRequest): Observable<ChecklistSchema> {
    const key = `${request.source}|${request.version}|${request.reference ?? ''}|${request.versionType ?? DEFAULT_VERSION_TYPE}`;
    const cached$ = this.cache.get(key);
    if (cached$) {
      return cached$;
    }

    const request$ = this.loadUncached(request).pipe(
      tap((schema) => this.registerLoaded(request.versionType ?? DEFAULT_VERSION_TYPE, schema)),
      catchError((error: unknown) => {
        // Evict failed requests so callers can retry later.
        this.cache.delete(key);
        return throwError(() => error);
      }),
      shareReplay(1),
    );

    this.cache.set(key, request$);
    return request$;
  }

  /** Guarda o catálogo da edição e o torna o `current` apenas se a edição for a ativa. */
  private registerLoaded(versionType: ChecklistVersionType, schema: ChecklistSchema): void {
    this.loadedByVersionType.set(versionType, schema);
    if (versionType === this.activeVersionType) {
      this.currentSignal.set(schema);
    }
  }

  /** Carrega pelo adapter da origem pedida e, se falhar, recorre à origem estática. */
  private loadUncached(request: ChecklistCatalogRequest): Observable<ChecklistSchema> {
    const adapter = this.adapters.find((candidate) => candidate.kind === request.source);
    if (!adapter) {
      return throwError(
        () => new Error(`Unknown checklist catalog source "${String(request.source)}".`),
      );
    }

    return this.loadFromAdapter(adapter, request).pipe(
      catchError((error: unknown) => this.fallbackToStatic(request, error)),
    );
  }

  /**
   * Lê o catálogo cru do adapter, normaliza, projeta a Simplificada quando o pedido é da edição 4
   * e congela o resultado. O fallback estático passa por aqui, então também projeta.
   */
  private loadFromAdapter(
    adapter: ChecklistCatalogAdapter,
    request: ChecklistCatalogRequest,
  ): Observable<ChecklistSchema> {
    return adapter.load(request).pipe(
      map((raw) => {
        const normalized = normalizeChecklistCatalog(raw);
        const catalog =
          request.versionType === ChecklistVersionType.Simplified
            ? projectSimplifiedCatalog(normalized)
            : normalized;
        return deepFreeze(catalog);
      }),
    );
  }

  /** Tenta a origem estática quando outra origem falha; propaga o erro se ela mesma falhou ou não existe. */
  private fallbackToStatic(
    request: ChecklistCatalogRequest,
    error: unknown,
  ): Observable<ChecklistSchema> {
    if (request.source === FALLBACK_SOURCE) {
      return throwError(() => error);
    }

    const fallback = this.adapters.find((candidate) => candidate.kind === FALLBACK_SOURCE);
    if (!fallback) {
      return throwError(() => error);
    }

    return this.loadFromAdapter(fallback, {
      version: request.version,
      source: FALLBACK_SOURCE,
      versionType: request.versionType,
    });
  }
}
