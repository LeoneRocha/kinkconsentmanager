import { take } from 'rxjs';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import {
  AnswersFormatVersion,
  ChecklistDraft,
  ChecklistSchema,
  ChecklistState,
  ChecklistViewMode,
  ChecklistViewModePreference,
  collectValidScaleValues,
  ScaleId,
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  SupportedLanguage,
} from '../models';
import { ChecklistReviewStatusType } from '../models/enums/checklist-review-status-type';
import { ChecklistVersionType } from '../models/enums/checklist-version-type';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../repositories/user-preferences.repository';
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import { StorageScopeService } from '../storage/storage-scope.service';
import { sanitizeResponseFields } from '../utils/checklist-answer-sanitizer';
import {
  buildCatalogRequestForVersion,
  CHECKLIST_FILLABLE_VERSIONS,
  resolveCatalogPath,
  isFillableVersion,
  resolveVersionType,
} from '../utils/checklist-version.helper';
import { shouldAdoptRemoteViewMode, toTimestamp } from '../utils/checklist-view-mode.helper';
import { isQuestionAnswered, isQuestionFilled } from '../utils/checklist-view.helpers';
import { sortSchemaGroupsForLanguage } from '../utils/group-order.helpers';
import { sortSchemaItemsForLanguage } from '../utils/question-order.helpers';
import { SIMPLIFIED_LEVELS } from '../utils/simplified-catalog.helper';
import { BaseStateService } from './base-state.service';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import {
  CHECKLIST_STORAGE_KEY,
  LocalStoragePersistenceService,
} from './local-storage-persistence.service';
import { QuestionTextService } from './question-text.service';

/** Versão do schema gravada no estado persistido e nos rascunhos novos (catálogo com enumeradores numéricos). */
const DEFAULT_SCHEMA_VERSION = '3.1';
/** Versões legadas (`1.0.0`, `1.1.0` e `2.0`) continuam aceitas na leitura; `3.0` e `3.1` são aceitas e `3.1` é gravada. */
const LEGACY_SCHEMA_VERSIONS: readonly string[] = ['1.0.0', '1.1.0', '2.0', '3.0'];
const ACCEPTED_SCHEMA_VERSIONS: ReadonlySet<string> = new Set([
  ...LEGACY_SCHEMA_VERSIONS,
  DEFAULT_SCHEMA_VERSION,
]);

/** Subconjunto do estado gravado em `localStorage`: só edição e preferências de navegação, nunca respostas. */
interface PersistedChecklistState {
  /** Schema ativo em modo somente leitura. */
  readonly schemaVersion: string;
  /** Edição em uso; ausente (registro antigo) equivale a `Minimal`. */
  readonly versionType?: ChecklistVersionType;
  /** Modo de visualização em uso; ausente enquanto nenhum foi escolhido ou salvo. */
  readonly viewMode?: ChecklistViewMode;
  /** Instante (ISO) da escolha do modo. */
  readonly viewModeUpdatedAt?: string;
  /** Índice da categoria ativa na navegação. */
  readonly activeCategoryIndex: number;
  readonly activeGroupUid?: string | null;
}

/**
 * Instantâneo descriptografado do autosave local ou em nuvem, usado por `restoreFromEncryptedAutosave`.
 * Todos os campos de navegação são opcionais para tolerar versões antigas do snapshot.
 */
export interface EncryptedChecklistSnapshot {
  readonly schemaVersion?: string;
  /** Ausente = v1 (mapa plano pelo ID legado); 2 = envelope por UID (strings); 3 = envelope por UID (números). */
  readonly formatVersion?: AnswersFormatVersion;
  /** Respostas indexadas pelo ID legado do item; snapshots v1/v2 trazem enumeradores em string, e v3 em número. */
  readonly answers: Readonly<Record<string, unknown>>;
  readonly viewMode?: ChecklistViewMode;
  readonly activeCategoryIndex?: number;
  readonly activeGroupUid?: string | null;
  readonly savedAt?: string | null;
  /** Versão do checklist; ausente (snapshot antigo) equivale a `Minimal`. */
  readonly versionType?: ChecklistVersionType;
}

/** Cria o estado inicial vazio: modo `stepper`, primeira categoria e nenhuma resposta. */
function createInitialChecklistState(): ChecklistState {
  return {
    schemaVersion: DEFAULT_SCHEMA_VERSION,
    answers: {},
    viewMode: 'stepper',
    viewModeUpdatedAt: null,
    activeCategoryIndex: 0,
    activeGroupUid: null,
    searchQuery: '',
    lastUpdatedAt: null,
  };
}

/** Campos que, sozinhos, não representam resposta (entrada fantasma). */
const META_ONLY_KEYS: ReadonlySet<string> = new Set([
  'reviewStatus',
  'origin',
  'rawPrimaryScale',
  'rawSecondaryScale',
  'rawOrigin',
  'rawReviewStatus',
  'rawOptOut',
  'questionUid',
  'legacyId',
  'selectedOptionUid',
  'selectedOptionUids',
]);

/** Indica se a resposta tem ao menos um campo além dos metadados. */
export function hasAnswerContent(response: ItemResponseValue): boolean {
  return Object.keys(response).some((key) => !META_ONLY_KEYS.has(key));
}

/** Indica se o valor é um objeto literal (não nulo e não array). */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Devolve o UID do grupo quando é uma string não vazia; caso contrário, `null`. */
function normalizeGroupUid(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

/** Campos de resposta que, informados sem `optOut`, desfazem uma recusa anterior. */
const CONTENT_KEYS: readonly (keyof ItemResponseValue)[] = [
  'primaryScale',
  'secondaryScale',
  'selectedOption',
  'selectedOptions',
  'otherText',
  'customText',
];

/** Um patch de conteúdo sem `optOut` remove a recusa antiga, senão a normalização apagaria o conteúdo novo. */
function dropStaleOptOut(
  existing: ItemResponseValue,
  patch: Partial<ItemResponseValue>,
): ItemResponseValue {
  if ('optOut' in patch || !CONTENT_KEYS.some((key) => key in patch)) {
    return existing;
  }
  const next = { ...existing } as {
    -readonly [K in keyof ItemResponseValue]: ItemResponseValue[K];
  };
  delete next.optOut;
  return next;
}

/**
 * Mescla o patch na resposta atual. Se o patch muda a opção escolhida sem trazer os UIDs
 * correspondentes, os UIDs antigos deixam de valer e são removidos.
 */
function dropStaleOptionUids(
  existing: ItemResponseValue,
  patch: Partial<ItemResponseValue>,
): ItemResponseValue {
  const { selectedOptionUid, selectedOptionUids, ...rest } = existing;
  const merged: ItemResponseValue = { ...rest, ...patch };
  const singleKept = 'selectedOption' in patch ? 'selectedOptionUid' in patch : true;
  const multiKept = 'selectedOptions' in patch ? 'selectedOptionUids' in patch : true;
  return {
    ...merged,
    ...(singleKept && selectedOptionUid !== undefined && !('selectedOptionUid' in patch)
      ? { selectedOptionUid }
      : {}),
    ...(multiKept && selectedOptionUids !== undefined && !('selectedOptionUids' in patch)
      ? { selectedOptionUids }
      : {}),
  };
}

/** Modos de visualização aceitos ao ler estado persistido ou snapshots. */
const CHECKLIST_VIEW_MODES: ReadonlySet<string> = new Set<ChecklistViewMode>([
  'stepper',
  'classic',
  'full',
  'quick_fill',
]);

/** Type guard que confirma se o valor é um `ChecklistViewMode` válido. */
function isChecklistViewMode(value: unknown): value is ChecklistViewMode {
  return typeof value === 'string' && CHECKLIST_VIEW_MODES.has(value);
}

/** Devolve o índice quando é um inteiro não negativo; caso contrário, `null`. */
function toValidCategoryIndex(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

/** Verifica propriedade própria sem depender do protótipo do objeto. */
function hasOwn(obj: object, key: string): boolean {
  return Object.hasOwn(obj, key);
}

/**
 * Estado central do checklist baseado em Signals: respostas, filtros, navegação por categoria e
 * persistência local das preferências. As respostas ficam só em memória e são salvas pelo autosave.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistStateService extends BaseStateService<ChecklistState> {
  private readonly persistence = inject(LocalStoragePersistenceService);
  private readonly scope = inject(StorageScopeService);
  private readonly maintenance = inject(ScopedStorageMaintenanceService);
  private readonly userPreferences = inject(USER_PREFERENCES_REPOSITORY_TOKEN);
  private readonly answersPayload = inject(ChecklistAnswersPayloadService);
  private readonly catalog = inject(ChecklistCatalogService);
  private readonly fillableVersions = inject(CHECKLIST_FILLABLE_VERSIONS);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  /** Edição cujo recarregamento do schema já foi tentado (evita laço quando o catálogo devolve outra edição). */
  private reloadAttemptedFor: ChecklistVersionType | null = null;
  private readonly questionText = inject(QuestionTextService);
  /** Catálogo como carregado (grupos e perguntas na ordem do `order`); `null` até `initializeSchema` ser chamado. */
  private readonly baseSchemaSignal = signal<ChecklistSchema | null>(null);
  /**
   * Schema ativo, com os grupos na ordem do idioma atual (`orderLanguage`, senão `order`; `UserCustom` só `order`) e,
   * nas edições Mínima e Completa, as perguntas de cada grupo em ordem alfabética. Recalcula ao trocar de idioma ou
   * quando as traduções carregam.
   */
  private readonly schemaSignal = computed<ChecklistSchema | null>(() => {
    const base = this.baseSchemaSignal();
    if (!base) {
      return null;
    }
    const grouped = sortSchemaGroupsForLanguage(base, this.questionText.groupOrders(base.groups));
    return sortSchemaItemsForLanguage(
      grouped,
      this.questionText.orderingContext(grouped.groups.flatMap((group) => group.items)),
    );
  });
  /** Rótulos localizados por ID de item, usados para a busca casar com o texto traduzido. */
  private readonly searchableLabelsSignal = signal<Readonly<Record<string, string>>>({});
  /** Indica se o usuário já escolheu o modo inicial na sessão atual. */
  private readonly startModeConfirmedSignal = signal<boolean>(false);
  /** Indica se havia estado de navegação persistido ou restaurado de um autosave. */
  private readonly hasPersistedStateSignal = signal<boolean>(false);
  /** O modo em `state.viewMode` veio de uma escolha ou de um salvamento, e não do padrão inicial. */
  private readonly viewModeSavedSignal = signal<boolean>(false);

  /** Versão do checklist em preenchimento (= versão do catálogo); `Minimal` (0) até um rascunho ou autosave informar outra. */
  private readonly versionTypeSignal = signal<ChecklistVersionType>(ChecklistVersionType.Minimal);

  readonly schema = this.schemaSignal;
  /** Versão do checklist em preenchimento (somente leitura). */
  readonly versionType = this.versionTypeSignal.asReadonly();
  /**
   * Indica se este app sabe preencher a edição do checklist (registro `FILLABLE_CHECKLIST_VERSIONS`) e, havendo catálogo
   * carregado, se ele é o da mesma edição; `false` impede o envio à nuvem (evita `Downgrade` 400 e perda de respostas).
   */
  readonly isVersionSupported = computed<boolean>(() => {
    const versionType = this.versionTypeSignal();
    const loadedVersionType = this.schemaSignal()?.versionType;
    return (
      isFillableVersion(versionType, this.fillableVersions) &&
      (loadedVersionType === undefined || loadedVersionType === versionType)
    );
  });
  /** Sinal somente leitura de que o modo inicial foi confirmado. */
  readonly hasConfirmedStartMode = this.startModeConfirmedSignal.asReadonly();
  readonly answers = this.select('answers');
  readonly viewMode = this.select('viewMode');
  /** Modo escolhido ou salvo com o preenchimento; `null` quando só existe o padrão inicial. */
  readonly savedViewMode = computed<ChecklistViewMode | null>(() =>
    this.viewModeSavedSignal() ? this.viewMode() : null,
  );
  /** Modo salvo com o instante da escolha, para sincronizar pela conta; `null` sem escolha ou sem data. */
  readonly viewModePreference = computed<ChecklistViewModePreference | null>(() => {
    const mode = this.savedViewMode();
    const updatedAt = this.stateSignal().viewModeUpdatedAt;
    return mode !== null && updatedAt ? { mode, updatedAt } : null;
  });
  readonly activeCategoryIndex = this.select('activeCategoryIndex');
  /** Texto atual do filtro de busca. */
  readonly searchQuery = this.select('searchQuery');
  /** Data ISO da última alteração das respostas, ou `null` quando não há alteração. */
  readonly lastUpdatedAt = this.select('lastUpdatedAt');

  /** Indica se a rota de preenchimento pode ser aberta: modo confirmado, estado persistido ou respostas existentes. */
  readonly canEnterFillRoute = computed<boolean>(
    () =>
      this.startModeConfirmedSignal() ||
      this.hasPersistedStateSignal() ||
      Object.keys(this.answers()).length > 0,
  );

  /** Total de itens de todos os grupos do catálogo carregado (`0` sem schema). */
  readonly totalItemsCount = computed<number>(() => {
    const schema = this.schemaSignal();
    if (!schema) {
      return 0;
    }
    return schema.groups.reduce((total, group) => total + group.items.length, 0);
  });

  /** Quantidade de itens respondidos, desconsiderando pré-preenchimentos ainda não revisados. */
  readonly answeredItemsCount = computed<number>(() => {
    const schema = this.schemaSignal();
    if (!schema) {
      return 0;
    }
    const answers = this.answers();
    let count = 0;

    for (const group of schema.groups) {
      for (const item of group.items) {
        const answer = hasOwn(answers, item.id) ? answers[item.id] : undefined;
        if (this.isItemAnswered(item, answer)) {
          count += 1;
        }
      }
    }

    return count;
  });

  /**
   * Há conteúdo que não é só pré-preenchimento do perfil (resposta parcial ou completa, ou texto): descartá-lo pede
   * confirmação.
   */
  readonly hasUserContent = computed<boolean>(() =>
    Object.values(this.answers()).some(
      (answer) => answer.reviewStatus !== ChecklistReviewStatusType.Prefilled,
    ),
  );

  /** Percentual de progresso (0 a 100) entre itens respondidos e total. */
  readonly progressPercentage = computed<number>(() => {
    const total = this.totalItemsCount();
    if (total === 0) {
      return 0;
    }
    return Math.round((this.answeredItemsCount() / total) * 100);
  });

  /** Grupos filtrados pela busca, casando o ID do item ou o rótulo traduzido; sem busca, todos os grupos. */
  readonly filteredGroups = computed<readonly GroupDefinition[]>(() => {
    const schema = this.schemaSignal();
    if (!schema) {
      return [];
    }

    const query = this.searchQuery().trim().toLowerCase();
    const labels = this.searchableLabelsSignal();

    if (!query) {
      return schema.groups;
    }

    return schema.groups
      .map((group) => {
        const items = group.items.filter((item) => {
          const matchesId = item.id.toLowerCase().includes(query);
          const label = hasOwn(labels, item.id) ? labels[item.id] : undefined;
          const matchesLabel = label ? label.toLowerCase().includes(query) : false;
          return matchesId || matchesLabel;
        });

        return { ...group, items };
      })
      .filter((group) => group.items.length > 0);
  });

  /**
   * Conta a que pertencem as respostas em memória e o rascunho local (`null` = visitante). Não muda com a sessão
   * expirada; só a limpeza de saída ou a entrada de outra conta a troca.
   */
  ownerAccountId: number | null = null;

  /** Inicia com o estado vazio e hidrata as preferências de navegação persistidas. */
  constructor() {
    super(createInitialChecklistState());
    this.migrateUnscopedNavigation();
    if (this.hydrateFromPersistence()) {
      this.persistCurrentState();
    }
    this.scope.onPreferenceScopeChange(() => this.reloadNavigationForScope());
    // Ao trocar o idioma a ordem dos grupos muda: a categoria ativa acompanha o grupo pelo UID.
    effect(() => {
      if (this.schemaSignal()) {
        untracked(() => this.realignActiveCategory());
      }
    });
    // Restore/import que muda a edição depois do schema carregado: recarrega o schema da edição do state.
    effect(() => {
      const versionType = this.versionTypeSignal();
      const base = this.baseSchemaSignal();
      untracked(() => this.reloadSchemaWhenEditionChanged(versionType, base));
    });
  }

  /**
   * Recarrega o schema quando a edição do state difere da do schema carregado (restore que termina depois de a página
   * abrir). Um único ponto, sem laço: tenta uma vez por edição e a categoria ativa é preservada pelo UID.
   */
  private reloadSchemaWhenEditionChanged(
    versionType: ChecklistVersionType,
    base: ChecklistSchema | null,
  ): void {
    if (base === null || resolveCatalogPath(versionType) === null) {
      return;
    }
    if ((base.versionType ?? ChecklistVersionType.Minimal) === versionType) {
      this.reloadAttemptedFor = null;
      return;
    }
    if (this.reloadAttemptedFor === versionType) {
      return;
    }
    this.reloadAttemptedFor = versionType;
    this.catalog
      .load(buildCatalogRequestForVersion(this.catalogRequest, versionType))
      .pipe(take(1))
      .subscribe({
        next: (schema) => {
          // Só aplica se a edição do state ainda é a pedida (outra troca pode ter ocorrido no meio).
          if (this.versionTypeSignal() === versionType) {
            this.initializeSchema(schema);
          }
        },
        error: () => {
          // Mantém o schema atual (o PUT segue bloqueado por `isVersionSupported`) e libera nova tentativa na
          // próxima mudança; o erro não altera o schema, então não há laço.
          this.reloadAttemptedFor = null;
        },
      });
  }

  /**
   * Associa o schema ativo, ativa no catálogo a edição dele (`?? Minimal`) e ajusta a categoria atual aos limites
   * válidos, preferindo o UID do grupo.
   */
  initializeSchema(schema: ChecklistSchema): void {
    this.baseSchemaSignal.set(schema);
    this.catalog.activate(schema.versionType ?? ChecklistVersionType.Minimal);
    const current = this.stateSignal();
    const resolved = this.resolveActiveCategory(
      current.activeGroupUid,
      current.activeCategoryIndex,
    );

    const uidChanged = (current.activeGroupUid ?? null) !== resolved.groupUid;
    if (
      current.schemaVersion !== schema.schemaVersion ||
      current.activeCategoryIndex !== resolved.index ||
      uidChanged
    ) {
      this.setState({
        schemaVersion: schema.schemaVersion,
        activeCategoryIndex: resolved.index,
        activeGroupUid: resolved.groupUid,
      });
    }

    // Estado legado (só índice) já persistido: regrava com o UID resolvido para não deixar `null` em disco.
    if (uidChanged && resolved.groupUid !== null && this.hasPersistedStateSignal()) {
      this.persistCurrentState();
    }
  }

  /**
   * Mescla um patch na resposta do item sem sobrescrever campos não relacionados, como papéis e notas.
   * Resposta que fica sem conteúdo é removida do estado.
   */
  setItemAnswer(itemId: string, patch: Partial<ItemResponseValue>): void {
    this.setItemAnswers([{ itemId, patch }]);
  }

  /** Aplica um lote de patches numa única atualização do estado (Pular em grupo). */
  setItemAnswers(
    changes: readonly { readonly itemId: string; readonly patch: Partial<ItemResponseValue> }[],
  ): void {
    if (changes.length === 0) {
      return;
    }
    const nextAnswers: Record<string, ItemResponseValue> = { ...this.stateSignal().answers };
    for (const { itemId, patch } of changes) {
      const existing = hasOwn(nextAnswers, itemId) ? nextAnswers[itemId] : {};
      const merged: ItemResponseValue = dropStaleOptionUids(
        dropStaleOptOut(existing, patch),
        patch,
      );
      const normalized = this.normalizeResponse(merged);
      if (normalized === null) {
        delete nextAnswers[itemId];
      } else {
        nextAnswers[itemId] = normalized;
      }
    }

    this.setState({
      answers: nextAnswers,
      lastUpdatedAt: new Date().toISOString(),
    });
  }

  /** Remove a resposta registrada de um item. */
  clearItemAnswer(itemId: string): void {
    const currentAnswers = this.stateSignal().answers;
    if (!hasOwn(currentAnswers, itemId)) {
      return;
    }

    const nextAnswers: Record<string, ItemResponseValue> = { ...currentAnswers };
    delete nextAnswers[itemId];

    this.setState({
      answers: nextAnswers,
      lastUpdatedAt: new Date().toISOString(),
    });
  }

  /** Troca o modo de visualização, registra o instante da escolha e persiste a preferência. */
  setViewMode(mode: ChecklistViewMode): void {
    this.viewModeSavedSignal.set(true);
    this.setState({ viewMode: mode, viewModeUpdatedAt: new Date().toISOString() });
    this.persistCurrentState();
  }

  /** Aplica o modo vindo da conta quando ele é o mais recente (ver `shouldAdoptRemoteViewMode`). */
  applyRemoteViewMode(remote: ChecklistViewModePreference): void {
    if (!shouldAdoptRemoteViewMode(remote, this.stateSignal().viewModeUpdatedAt)) {
      return;
    }
    this.viewModeSavedSignal.set(true);
    this.setState({ viewMode: remote.mode, viewModeUpdatedAt: remote.updatedAt });
    this.persistCurrentState();
  }

  /** Confirma o modo inicial, liberando a rota de preenchimento (`/checklist/fill`); aplica o modo quando informado. */
  confirmStartMode(mode?: ChecklistViewMode): void {
    // Sem modo informado (importação), vale o modo que vai abrir, que passa a ser o salvo.
    this.setViewMode(mode ?? this.stateSignal().viewMode);
    this.startModeConfirmedSignal.set(true);
    // Ao abrir o preenchimento, a escolha salva acompanha a edição em uso.
    this.userPreferences.saveEditionChoice(this.versionTypeSignal());
  }

  /** Define a categoria ativa (limitada aos limites do schema), registra o UID do grupo e persiste ambos. */
  setActiveCategory(index: number): void {
    const clamped = this.clampCategoryIndex(index, this.schemaSignal());
    const groupUid = this.navigationGroups()[clamped]?.groupUid ?? null;
    this.setState({ activeCategoryIndex: clamped, activeGroupUid: groupUid });
    this.persistCurrentState();
  }

  /** Avança para a próxima categoria; devolve `false` quando já está na última ou não há schema. */
  nextCategory(): boolean {
    const schema = this.schemaSignal();
    if (!schema || schema.groups.length === 0) {
      return false;
    }

    const currentIndex = this.stateSignal().activeCategoryIndex;
    if (currentIndex < schema.groups.length - 1) {
      this.setActiveCategory(currentIndex + 1);
      return true;
    }

    return false;
  }

  /** Atualiza o filtro de busca, que é transitório e não é persistido. */
  setSearchQuery(query: string): void {
    this.setState({ searchQuery: query });
  }

  /** Registra os rótulos localizados por ID de item para que a busca encontre o texto traduzido. */
  setSearchableLabels(labels: Readonly<Record<string, string>>): void {
    this.searchableLabelsSignal.set({ ...labels });
  }

  /**
   * Indica se, lido pelo catálogo informado (o da edição do arquivo) como em `importDraft`, o rascunho deixa ao menos
   * uma resposta com conteúdo. Não altera o estado nem o catálogo ativo.
   */
  hasImportableAnswers(draft: ChecklistDraft, schema: ChecklistSchema): boolean {
    const edition = resolveVersionType(draft.versionType) ?? ChecklistVersionType.Minimal;
    const byLegacyId = this.answersPayload.parseForSchema(JSON.stringify(draft.answers), schema);
    return Object.keys(this.normalizeEntries(byLegacyId, edition)).length > 0;
  }

  /**
   * Importa o rascunho na ordem por edição: resolve o `versionType` do JSON, carrega e ativa o catálogo dela e só então
   * importa (as respostas só da Completa dependem do catálogo certo). Falha de carga propaga e nada é alterado.
   */
  async importDraftWithEdition(draft: ChecklistDraft): Promise<void> {
    const versionType = resolveVersionType(draft.versionType);
    if (versionType === null || !isFillableVersion(versionType, this.fillableVersions)) {
      return; // recusada antes de tocar o catálogo ativo: nunca deixar a Completa ativa sobre um state Mínimo
    }
    await this.catalog.ensureEditionActive(versionType);
    this.importDraft(draft);
  }

  /**
   * Substitui as respostas por as de um rascunho importado (formato 1 ou 2) e atualiza a data de modificação.
   * Quando o rascunho traz UIDs, eles prevalecem sobre os IDs legados; o estado interno segue indexado pelo ID legado.
   */
  importDraft(draft: ChecklistDraft): void {
    const resolvedVersionType = resolveVersionType(draft.versionType);
    if (
      resolvedVersionType === null ||
      !isFillableVersion(resolvedVersionType, this.fillableVersions)
    ) {
      return; // versão desconhecida ou edição ainda não preenchível no app: recusada, como no processador de import
    }
    // Mesma leitura do snapshot: pergunta ou opção que não existe mais no catálogo é descartada.
    const nextAnswers = Object.fromEntries(
      Object.entries(this.normalizeSnapshotAnswers(draft.answers, resolvedVersionType)).filter(
        ([, answer]) => hasAnswerContent(answer),
      ),
    );

    this.setState({
      answers: nextAnswers,
      lastUpdatedAt: new Date().toISOString(),
    });
    this.versionTypeSignal.set(resolvedVersionType);
    this.startModeConfirmedSignal.set(true);
    this.persistIfAlreadySaved();
  }

  /**
   * Restaura respostas e preferências de navegação de um snapshot de autosave descriptografado.
   * Snapshots com versão de schema desconhecida são ignorados.
   */
  restoreFromEncryptedAutosave(snapshot: EncryptedChecklistSnapshot): void {
    if (snapshot.schemaVersion && !ACCEPTED_SCHEMA_VERSIONS.has(snapshot.schemaVersion)) {
      return;
    }

    const edition = this.resolveRestoredVersionType(snapshot.versionType);
    const restoredAnswers = this.normalizeSnapshotAnswers(
      snapshot.answers,
      edition,
      snapshot.formatVersion,
    );
    const nextViewMode = this.resolveSnapshotViewMode(snapshot.viewMode);
    if (isChecklistViewMode(snapshot.viewMode)) {
      this.viewModeSavedSignal.set(true);
    }
    const nextCategory = this.resolveSnapshotNavigation(snapshot);

    const nextLastUpdatedAt =
      typeof snapshot.savedAt === 'string' ? snapshot.savedAt : this.stateSignal().lastUpdatedAt;

    this.setState({
      answers: restoredAnswers,
      viewMode: nextViewMode,
      activeCategoryIndex: nextCategory.index,
      activeGroupUid: nextCategory.groupUid,
      lastUpdatedAt: nextLastUpdatedAt,
    });
    this.versionTypeSignal.set(edition);
    this.hasPersistedStateSignal.set(true);
    this.persistCurrentState();
  }

  /**
   * Preserva a versão restaurada, inclusive a desconhecida (número fora do enum) ou sem catálogo, em vez de rebaixar
   * para a Mínima; ausente (snapshot antigo) é Mínima. O 0 é válido: nunca usar checagem falsy.
   */
  private resolveRestoredVersionType(raw: unknown): ChecklistVersionType {
    const resolved = resolveVersionType(raw);
    if (resolved !== null) {
      return resolved;
    }
    return typeof raw === 'number' ? (raw as ChecklistVersionType) : ChecklistVersionType.Minimal;
  }

  /** Converte as respostas brutas do snapshot em respostas válidas por ID legado, descartando as vazias. */
  private normalizeSnapshotAnswers(
    rawAnswers: unknown,
    edition: ChecklistVersionType,
    formatVersion?: AnswersFormatVersion,
  ): Record<string, ItemResponseValue> {
    if (!isPlainObject(rawAnswers)) {
      return {};
    }
    const byLegacyId = this.answersPayload.parseObject(
      formatVersion === 2 || formatVersion === 3
        ? { formatVersion, answers: rawAnswers }
        : rawAnswers,
    );
    return this.normalizeEntries(byLegacyId, edition);
  }

  /** Sanitiza as respostas já resolvidas pelo catálogo, descartando as que ficam sem conteúdo. */
  private normalizeEntries(
    byLegacyId: Readonly<Record<string, ItemResponseValue>>,
    edition: ChecklistVersionType,
  ): Record<string, ItemResponseValue> {
    const restoredAnswers: Record<string, ItemResponseValue> = {};
    for (const [itemId, rawValue] of Object.entries(byLegacyId)) {
      const normalized = this.normalizeResponse(rawValue, edition);
      if (normalized !== null) {
        restoredAnswers[itemId] = normalized;
      }
    }
    return restoredAnswers;
  }

  /** Usa o modo do snapshot quando válido; caso contrário, mantém o modo atual. */
  private resolveSnapshotViewMode(viewMode: unknown): ChecklistViewMode {
    return isChecklistViewMode(viewMode) ? viewMode : this.stateSignal().viewMode;
  }

  /** Resolve categoria ativa do snapshot, mantendo a atual quando ele não traz UID nem índice. */
  private resolveSnapshotNavigation(snapshot: EncryptedChecklistSnapshot): {
    index: number;
    groupUid: string | null;
  } {
    const snapshotGroupUid = normalizeGroupUid(snapshot.activeGroupUid);
    const snapshotIndex = toValidCategoryIndex(snapshot.activeCategoryIndex);

    if (snapshotGroupUid === null && snapshotIndex === null) {
      return {
        index: this.stateSignal().activeCategoryIndex,
        groupUid: this.stateSignal().activeGroupUid ?? null,
      };
    }
    return this.resolveActiveCategory(snapshotGroupUid, snapshotIndex ?? 0);
  }

  /** Monta um rascunho portátil e imutável com clones das respostas atuais e o idioma informado. */
  exportDraftSnapshot(language: SupportedLanguage): ChecklistDraft {
    const current = this.stateSignal();
    const clonedAnswers: Record<string, ItemResponseValue> = {};

    for (const [itemId, response] of Object.entries(current.answers)) {
      clonedAnswers[itemId] = {
        ...response,
        ...(response.selectedOptions ? { selectedOptions: [...response.selectedOptions] } : {}),
      };
    }

    return {
      schemaVersion: this.schemaSignal()?.schemaVersion ?? current.schemaVersion,
      exportedAt: new Date().toISOString(),
      language,
      versionType: this.versionTypeSignal(),
      answers: clonedAnswers,
    };
  }

  /** Limpa respostas e navegação, zera as confirmações e apaga o estado persistido do dono atual. */
  resetAllAnswers(): void {
    // Antes de limpar a memória, que entra na escolha da chave.
    const key = this.navigationKey();
    this.resetAnswersInMemory();
    this.persistence.clear(key);
  }

  /** Limpa respostas e navegação só da memória (saída e troca de conta); nada é apagado do navegador. */
  resetAnswersInMemory(): void {
    this.setState({
      answers: {},
      viewModeUpdatedAt: null,
      activeCategoryIndex: 0,
      activeGroupUid: null,
      lastUpdatedAt: null,
      searchQuery: '',
    });
    this.versionTypeSignal.set(ChecklistVersionType.Minimal);
    this.hasPersistedStateSignal.set(false);
    this.startModeConfirmedSignal.set(false);
    this.viewModeSavedSignal.set(false);
  }

  /**
   * Relê modo, categoria e edição do escopo ativo, sem gravar. Com respostas ou modo confirmado, a memória prevalece.
   */
  reloadNavigationForScope(): void {
    if (this.startModeConfirmedSignal() || Object.keys(this.answers()).length > 0) {
      return;
    }
    const { viewMode } = createInitialChecklistState();
    this.setState({
      viewMode,
      viewModeUpdatedAt: null,
      activeCategoryIndex: 0,
      activeGroupUid: null,
    });
    this.versionTypeSignal.set(ChecklistVersionType.Minimal);
    this.hasPersistedStateSignal.set(false);
    this.viewModeSavedSignal.set(false);
    this.hydrateFromPersistence();
    // De outra edição, o schema é recarregado pelo efeito e a categoria se ajusta a ele.
    const loaded = this.schemaSignal();
    if (
      loaded !== null &&
      (loaded.versionType ?? ChecklistVersionType.Minimal) === this.versionTypeSignal()
    ) {
      this.realignActiveCategory();
    }
  }

  /** Limpa a confirmação do modo inicial para o usuário escolher o modo de novo em `/checklist`. */
  clearStartModeConfirmation(): void {
    this.startModeConfirmedSignal.set(false);
  }

  /** Indica se o item está respondido: tem valor e não é um pré-preenchimento sem revisão. */
  isItemAnswered(item: ItemDefinition, answer: ItemResponseValue | undefined): boolean {
    return isQuestionAnswered(item, answer);
  }

  /** Indica se o item tem valor, incluindo pré-preenchimentos. */
  isItemFilled(item: ItemDefinition, answer: ItemResponseValue | undefined): boolean {
    return isQuestionFilled(item, answer);
  }

  /** Marca como revisados os itens pré-preenchidos que têm valor; não faz nada se nada mudar. */
  markItemsReviewed(itemIds: readonly string[]): void {
    const schema = this.schemaSignal();
    const currentAnswers = this.stateSignal().answers;
    let nextAnswers: Record<string, ItemResponseValue> | null = null;

    for (const itemId of itemIds) {
      const existing = hasOwn(currentAnswers, itemId) ? currentAnswers[itemId] : undefined;
      if (existing?.reviewStatus !== ChecklistReviewStatusType.Prefilled) {
        continue;
      }
      const definition = schema?.groups
        .flatMap((group) => group.items)
        .find((item) => item.id === itemId);
      if (!definition || !isQuestionFilled(definition, existing)) {
        continue;
      }
      nextAnswers ??= { ...currentAnswers };
      nextAnswers[itemId] = { ...existing, reviewStatus: ChecklistReviewStatusType.Reviewed };
    }

    if (nextAnswers === null) {
      return;
    }
    this.setState({ answers: nextAnswers, lastUpdatedAt: new Date().toISOString() });
  }

  /** Aplica entradas pré-preenchidas sobre um estado vazio; é ignorado quando já existem respostas. */
  applyPrefill(answers: Readonly<Record<string, ItemResponseValue>>): void {
    if (Object.keys(this.stateSignal().answers).length > 0) {
      return;
    }
    const nextAnswers: Record<string, ItemResponseValue> = {};
    for (const [itemId, response] of Object.entries(answers)) {
      if (response.reviewStatus !== ChecklistReviewStatusType.Prefilled) {
        continue;
      }
      const normalized = this.normalizeResponse(response);
      if (normalized !== null) {
        nextAnswers[itemId] = normalized;
      }
    }
    if (Object.keys(nextAnswers).length === 0) {
      return;
    }
    this.setState({ answers: nextAnswers, lastUpdatedAt: new Date().toISOString() });
  }

  /** Define a edição do checklist em preenchimento (subida de edição); o chamador já ativou o schema dela. */
  setVersionType(versionType: ChecklistVersionType): void {
    this.versionTypeSignal.set(versionType);
    this.persistIfAlreadySaved();
  }

  /**
   * Acrescenta as respostas pré-preenchidas (`prefilled`) de itens que ainda não têm resposta; as existentes nunca mudam.
   * Usado após a subida de edição, quando o servidor preenche com o perfil só as perguntas novas.
   */
  mergePrefill(answers: Readonly<Record<string, ItemResponseValue>>): void {
    const currentAnswers = this.stateSignal().answers;
    const nextAnswers: Record<string, ItemResponseValue> = { ...currentAnswers };
    let added = false;
    for (const [itemId, response] of Object.entries(answers)) {
      if (
        hasOwn(currentAnswers, itemId) ||
        response.reviewStatus !== ChecklistReviewStatusType.Prefilled
      ) {
        continue;
      }
      const normalized = this.normalizeResponse(response);
      if (normalized !== null) {
        nextAnswers[itemId] = normalized;
        added = true;
      }
    }
    if (added) {
      this.setState({ answers: nextAnswers, lastUpdatedAt: new Date().toISOString() });
    }
  }

  /**
   * Lê a edição e as preferências de navegação do armazenamento local, aceitando só versões de schema conhecidas.
   * A edição é definida aqui, antes de qualquer carga do catálogo. Devolve `true` quando o registro precisa ser
   * regravado, para sair sem as respostas em texto puro de formatos legados ou sem a edição inválida.
   */
  private hydrateFromPersistence(): boolean {
    const persisted = this.persistence.load<unknown>(this.navigationKey());
    if (!isPlainObject(persisted)) {
      return false;
    }

    const persistedVersion = persisted['schemaVersion'];
    if (typeof persistedVersion !== 'string' || !ACCEPTED_SCHEMA_VERSIONS.has(persistedVersion)) {
      return false;
    }

    const versionType = this.resolvePersistedVersionType(persisted['versionType']);
    if (versionType !== null) {
      this.versionTypeSignal.set(versionType);
    }

    const rawViewMode = persisted['viewMode'];
    const viewMode: ChecklistViewMode = isChecklistViewMode(rawViewMode) ? rawViewMode : 'stepper';
    this.viewModeSavedSignal.set(isChecklistViewMode(rawViewMode));
    const activeCategoryIndex = toValidCategoryIndex(persisted['activeCategoryIndex']) ?? 0;

    const activeGroupUid = normalizeGroupUid(persisted['activeGroupUid']);

    const rawUpdatedAt = persisted['viewModeUpdatedAt'];
    const viewModeUpdatedAt =
      isChecklistViewMode(rawViewMode) &&
      typeof rawUpdatedAt === 'string' &&
      toTimestamp(rawUpdatedAt) !== null
        ? rawUpdatedAt
        : null;

    this.setState({
      viewMode,
      viewModeUpdatedAt,
      activeCategoryIndex,
      activeGroupUid,
    });
    this.hasPersistedStateSignal.set(true);

    return (
      versionType === null || hasOwn(persisted, 'answers') || hasOwn(persisted, 'lastUpdatedAt')
    );
  }

  /**
   * Chave da navegação: a do dono das respostas em memória, para uma sessão expirada não escrever sobre a do
   * visitante; sem dono, a do visitante quando há respostas e, sem elas, a do escopo de preferências.
   */
  private navigationKey(): string {
    const hasAnswers = Object.keys(this.answers()).length > 0;
    return resolveScopedStorageKey(
      CHECKLIST_STORAGE_KEY,
      this.ownerAccountId ?? (hasAnswers ? null : this.scope.preferenceUserId()),
    );
  }

  /** Move o registro sem sufixo para o do visitante, já sem as respostas em texto puro de formatos legados. */
  private migrateUnscopedNavigation(): void {
    this.maintenance.migrateLegacyKey(CHECKLIST_STORAGE_KEY, null);
    const guestKey = resolveScopedStorageKey(CHECKLIST_STORAGE_KEY, null);
    // Sendo este o escopo ativo, a leitura que vem em seguida já regrava o registro, no formato atual.
    if (guestKey === this.navigationKey()) {
      return;
    }
    const record = this.persistence.load<unknown>(guestKey);
    if (isPlainObject(record) && (hasOwn(record, 'answers') || hasOwn(record, 'lastUpdatedAt'))) {
      const clean = Object.fromEntries(
        Object.entries(record).filter(
          ([field]) => field !== 'answers' && field !== 'lastUpdatedAt',
        ),
      );
      this.persistence.save(clean, guestKey);
    }
  }

  /** Edição do registro salvo (ausente é Mínima); `null` quando é inválida ou o app não a preenche. */
  private resolvePersistedVersionType(raw: unknown): ChecklistVersionType | null {
    const resolved = resolveVersionType(raw);
    return resolved !== null && isFillableVersion(resolved, this.fillableVersions)
      ? resolved
      : null;
  }

  /**
   * Regrava só quando já há estado ou modo salvo: criar o registro aqui liberaria `/checklist/fill` sem a pessoa ter
   * escolhido o modo.
   */
  private persistIfAlreadySaved(): void {
    if (this.hasPersistedStateSignal() || this.viewModeSavedSignal()) {
      this.persistCurrentState();
    }
  }

  /** Grava no armazenamento local somente versão do schema, edição, modo de visualização e categoria ativa. */
  private persistCurrentState(): void {
    const current = this.stateSignal();
    const payload: PersistedChecklistState = {
      schemaVersion: current.schemaVersion,
      versionType: this.versionTypeSignal(),
      viewMode: this.savedViewMode() ?? undefined,
      viewModeUpdatedAt: current.viewModeUpdatedAt ?? undefined,
      activeCategoryIndex: current.activeCategoryIndex,
      activeGroupUid: current.activeGroupUid ?? null,
    };
    this.persistence.save(payload, this.navigationKey());
  }

  /** Reposiciona o índice da categoria ativa pelo UID do grupo, após uma troca na ordem dos grupos. */
  private realignActiveCategory(): void {
    const current = this.stateSignal();
    const resolved = this.resolveActiveCategory(
      current.activeGroupUid,
      current.activeCategoryIndex,
    );
    if (
      resolved.index !== current.activeCategoryIndex ||
      resolved.groupUid !== (current.activeGroupUid ?? null)
    ) {
      this.setState({ activeCategoryIndex: resolved.index, activeGroupUid: resolved.groupUid });
    }
  }

  /** Grupos usados na navegação: os filtrados pela busca, quando houver, senão todos os do schema. */
  private navigationGroups(): readonly GroupDefinition[] {
    const filtered = this.filteredGroups();
    if (filtered.length > 0) {
      return filtered;
    }
    return this.schemaSignal()?.groups ?? [];
  }

  /**
   * Resolve primeiro pelo UID do grupo; se ele não existir, cai no índice limitado.
   * Sem schema carregado, preserva o UID para resolução posterior em `initializeSchema`.
   */
  private resolveActiveCategory(
    groupUid: string | null | undefined,
    fallbackIndex: number,
  ): { readonly index: number; readonly groupUid: string | null } {
    const schema = this.schemaSignal();
    const safeUid = normalizeGroupUid(groupUid);
    if (!schema) {
      return { index: this.clampCategoryIndex(fallbackIndex, null), groupUid: safeUid };
    }

    const groups = this.navigationGroups();
    const uidIndex =
      safeUid === null ? -1 : groups.findIndex((group) => group.groupUid === safeUid);
    const index = uidIndex >= 0 ? uidIndex : this.clampCategoryIndex(fallbackIndex, schema);
    return { index, groupUid: groups[index]?.groupUid ?? null };
  }

  /** Limita o índice ao intervalo válido de grupos do schema, tratando valores não finitos como `0`. */
  private clampCategoryIndex(index: number, schema: ChecklistSchema | null): number {
    const safeIndex = Number.isFinite(index) ? Math.trunc(index) : 0;
    if (!schema) {
      return Math.max(0, safeIndex);
    }
    if (schema.groups.length === 0) {
      return 0;
    }
    return Math.max(0, Math.min(safeIndex, schema.groups.length - 1));
  }

  /**
   * Níveis aceitos. Para o que é respondido na tela (sem edição), valem os do catálogo carregado. Para conteúdo que
   * chega (nuvem, rascunho, importação), valem os da edição dele: validar uma resposta da Mínima ou da Completa pelas
   * escalas da Simplificada apagaria os níveis 2 e 5.
   */
  private validScalesFor(edition: ChecklistVersionType | undefined): ReadonlySet<ScaleId> {
    const schema = this.schemaSignal();
    if (
      edition === undefined ||
      (schema !== null && (schema.versionType ?? ChecklistVersionType.Minimal) === edition)
    ) {
      return collectValidScaleValues(schema);
    }
    return edition === ChecklistVersionType.Simplified
      ? SIMPLIFIED_LEVELS
      : collectValidScaleValues(null);
  }

  /** Sanitiza uma resposta bruta pelas escalas da edição; devolve `null` quando só restam metadados. */
  private normalizeResponse(
    raw: unknown,
    edition?: ChecklistVersionType,
  ): ItemResponseValue | null {
    if (!isPlainObject(raw)) {
      return null;
    }

    const validScales = this.validScalesFor(edition);
    const cleaned = sanitizeResponseFields(raw, (scale) => validScales.has(scale));
    return hasAnswerContent(cleaned) ? cleaned : null;
  }
}
