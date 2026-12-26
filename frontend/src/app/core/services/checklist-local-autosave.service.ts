import { inject, Injectable, signal } from '@angular/core';
import {
  AnswersFormatVersion,
  ChecklistVersionType,
  ChecklistViewMode,
  ItemResponseValue,
  SupportedLanguage,
} from '../models';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import { isStorageUserId, resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_DECLINED_GUEST_DRAFT_KEY,
} from '../storage/storage-keys.constants';
import { StorageScopeService } from '../storage/storage-scope.service';
import { toTimestamp } from '../utils/checklist-view-mode.helper';
import { resolveVersionType } from '../utils/checklist-version.helper';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistStateService } from './checklist-state.service';
import { CryptoService } from './crypto.service';
import { I18nService } from './i18n.service';
import { StorageService } from './storage.service';

/**
 * Nome base do snapshot cifrado; a chave gravada leva o sufixo do dono das respostas. Sem sufixo, é o rascunho
 * anterior ao escopo, ainda por migrar.
 */
export const CHECKLIST_ENCRYPTED_AUTOSAVE_KEY = 'kcm_checklist_autosave_enc_v1';
/** Nome base da preferência (booleana) do autosave local; a chave leva o sufixo do escopo de preferências. */
export { CHECKLIST_AUTOSAVE_ENABLED_KEY };

/** Formato das respostas gravado nos snapshots atuais (envelope por UID, enumeradores numéricos); a leitura aceita v1, v2 e v3. */
const ANSWERS_SNAPSHOT_FORMAT_VERSION: AnswersFormatVersion = 3;

/** Conteúdo do snapshot cifrado: respostas, idioma, modo de visualização e categoria ativa. */
export interface ChecklistEncryptedAutosavePayload {
  /** Ausente em snapshots antigos (v1); a gravação atual usa sempre 3. */
  readonly formatVersion?: AnswersFormatVersion;
  readonly schemaVersion: string;
  /** Versão do checklist; ausente (snapshot antigo) equivale a Mínima. */
  readonly versionType?: ChecklistVersionType;
  readonly savedAt: string;
  readonly language: SupportedLanguage;
  /** Ausente quando nenhum modo foi escolhido (inclusive em snapshots antigos). */
  readonly viewMode?: ChecklistViewMode;
  readonly activeCategoryIndex: number;
  readonly activeGroupUid?: string | null;
  /** Conta dona das respostas; fica só dentro do conteúdo cifrado. Ausente = visitante. */
  readonly ownerAccountId?: number;
  readonly answers: Readonly<Record<string, ItemResponseValue>>;
}

/** Resultado de `save`: se gravou e a data do snapshot. */
export interface ChecklistLocalAutosaveResult {
  readonly saved: boolean;
  readonly savedAt: string | null;
}

/** Resultado de `restore`: se houve restauração e a data do snapshot. */
export interface ChecklistLocalRestoreResult {
  readonly restored: boolean;
  readonly savedAt: string | null;
}

/**
 * Serviço dedicado à persistência local criptografada (AES-GCM 256-bit no `localStorage`)
 * para visitantes anônimos e migração de rascunho no início de sessão autenticada.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistLocalAutosaveService {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly answersPayload = inject(ChecklistAnswersPayloadService);
  private readonly catalog = inject(ChecklistCatalogService);
  private readonly i18n = inject(I18nService);
  private readonly storageRepository = inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
  private readonly crypto = inject(CryptoService);
  private readonly storage = inject(StorageService);
  private readonly scope = inject(StorageScopeService);
  private readonly maintenance = inject(ScopedStorageMaintenanceService);

  /** Numera gravações e remoções, na ordem em que foram pedidas. */
  private writeSequence = 0;
  /** Por chave, o número da última gravação feita ou remoção: nada mais antigo que isso é gravado. */
  private readonly supersededUpTo = new Map<string, number>();
  /** Remoções pedidas de fora; uma leitura em andamento durante uma delas não é aplicada. */
  private clearCount = 0;
  /** Chaves cujo conteúdo não decifrou na última leitura: a reconciliação não as apaga. */
  private readonly unreadableKeys = new Set<string>();

  /** `lastUpdatedAt` das respostas de visitante ainda não reconciliadas; `undefined` quando não há. */
  private guestAnswersSince: string | null | undefined;

  /**
   * As respostas em memória foram preenchidas como visitante e a conta que entrou ainda não as reconciliou. Sem isso,
   * o rascunho do visitante não pertence às respostas em memória. Ao ligar, guarda como elas estavam, para saber se
   * foram alteradas depois, já com a conta autenticada.
   */
  get hasGuestAnswers(): boolean {
    return this.guestAnswersSince !== undefined;
  }

  set hasGuestAnswers(value: boolean) {
    this.guestAnswersSince = value ? this.checklistState.lastUpdatedAt() : undefined;
  }

  /** Preferência do usuário pelo autosave local; ligada por padrão. */
  private readonly enabledSignal = signal<boolean>(this.readInitialEnabled());
  /** Indica se o navegador suporta criptografia (Web Crypto). */
  private readonly encryptedSignal = signal<boolean>(this.crypto.isSupported());
  /** Evita repetir a restauração na mesma sessão, salvo quando forçada. */
  private hasAttemptedRestore = false;
  /** Migração da chave legada em andamento, compartilhada entre chamadas concorrentes. */
  private legacyMigrationPromise: Promise<boolean> | null = null;

  /** Autosave local habilitado (somente leitura). */
  readonly isEnabled = this.enabledSignal.asReadonly();
  /** Indica se o snapshot é gravado cifrado (somente leitura). */
  readonly isEncrypted = this.encryptedSignal.asReadonly();

  constructor() {
    this.scope.onPreferenceScopeChange(() => this.enabledSignal.set(this.readInitialEnabled()));
  }

  /**
   * Inicializa a chave criptográfica não extraível em IndexedDB e executa migração transparente
   * caso exista uma chave legada em `sessionStorage`.
   */
  initializeSessionKey(): void {
    void this.migrateLegacyDraftIfNeeded()
      .then(() => this.crypto.getOrInitializeSessionKey())
      .catch(() => undefined);
  }

  /**
   * Migra o rascunho anterior ao escopo: primeiro o recifra, se ainda depender da chave legada de `sessionStorage`, e
   * depois o move para a chave do dono. Pode ser repetida; `true` quando houve recifragem.
   */
  migrateLegacyDraftIfNeeded(): Promise<boolean> {
    if (
      !this.crypto.hasLegacySessionKey() &&
      this.storage.getLocalRaw(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY) === null
    ) {
      return Promise.resolve(false);
    }

    this.legacyMigrationPromise ??= this.runLegacyMigration().finally(() => {
      this.legacyMigrationPromise = null;
    });

    return this.legacyMigrationPromise;
  }

  /**
   * Habilita ou desabilita o salvamento automático local e persiste a preferência.
   */
  setEnabled(enabled: boolean): void {
    this.enabledSignal.set(enabled);
    this.storageRepository.set(this.enabledKey(), enabled, undefined, 'local');
  }

  /**
   * Constrói o snapshot completo do preenchimento atual para criptografia local.
   */
  buildPayload(): ChecklistEncryptedAutosavePayload {
    const draft = this.checklistState.exportDraftSnapshot(this.i18n.currentLang());
    // Chave pelo ID legado (mesma forma do estado interno, lida por `parse` e por versões antigas do app);
    // cada resposta já carrega `questionUid`/`legacyId` e os UIDs das opções.
    return {
      formatVersion: ANSWERS_SNAPSHOT_FORMAT_VERSION,
      schemaVersion: draft.schemaVersion,
      versionType: this.checklistState.versionType(),
      savedAt: new Date().toISOString(),
      language: draft.language,
      viewMode: this.checklistState.savedViewMode() ?? undefined,
      activeCategoryIndex: this.checklistState.activeCategoryIndex(),
      activeGroupUid: this.checklistState.state().activeGroupUid ?? null,
      ownerAccountId: this.checklistState.ownerAccountId ?? undefined,
      answers: draft.answers,
    };
  }

  /**
   * Verifica se o dono atual das respostas (ou o visitante) tem rascunho armazenado.
   */
  hasStoredDraft(): boolean {
    return this.storageRepository
      .keys('local')
      .includes(this.draftKey(this.checklistState.ownerAccountId));
  }

  /**
   * Descriptografa o rascunho do dono atual das respostas; sem dono, só o do visitante. Migra antes o rascunho
   * anterior ao escopo. Um rascunho de outra conta nunca é devolvido nem apagado.
   */
  async readEncryptedDraft(): Promise<ChecklistEncryptedAutosavePayload | null> {
    await this.migrateLegacyDraftIfNeeded();
    if (this.storage.getLocalRaw(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY) === null) {
      this.crypto.clearLegacySessionKey();
    }

    const stored = await this.readStored(this.checklistState.ownerAccountId);
    return stored === null ? null : this.prepareDraft(stored);
  }

  /** As respostas em memória como rascunho, na foto do momento; `null` sem respostas. */
  snapshotAnswers(): ChecklistEncryptedAutosavePayload | null {
    return this.hasAnswersInMemory() ? this.memoryDraft() : null;
  }

  /**
   * Rascunho que a conta leva para a reconciliação com a nuvem. As respostas em memória têm prioridade. O rascunho do
   * visitante passa para a conta (movido, nunca copiado); havendo também o da conta, vale o mais recente, e o do
   * visitante continua guardado quando perde. `isCurrent` é conferido depois de cada espera. `snapshot` é a foto das
   * respostas tirada antes da consulta à conta: o que mudar durante a espera continua pendente.
   */
  async takePendingDraft(
    isCurrent: () => boolean,
    snapshot: ChecklistEncryptedAutosavePayload | null,
  ): Promise<ChecklistEncryptedAutosavePayload | null> {
    const accountId = this.checklistState.ownerAccountId;
    if (accountId === null) {
      return this.hasAnswersInMemory()
        ? (snapshot ?? this.memoryDraft())
        : this.readEncryptedDraft();
    }
    if (this.hasAnswersInMemory() && !this.hasGuestAnswers) {
      return snapshot ?? this.memoryDraft();
    }

    await this.migrateLegacyDraftIfNeeded();
    const account = await this.readAccountDraft(accountId);
    const guest = await this.readStored(null);
    if (!isCurrent() || this.checklistState.ownerAccountId !== accountId) {
      return null;
    }
    if (this.hasAnswersInMemory()) {
      return this.hasGuestAnswers
        ? this.claimGuestAnswers(
            accountId,
            account,
            guest,
            snapshot ?? this.memoryDraft(),
            isCurrent,
          )
        : (snapshot ?? this.memoryDraft());
    }

    // Sem respostas em memória, nada do visitante resta a reconciliar.
    this.hasGuestAnswers = false;
    const winner = this.claimGuestDraft(accountId, account, guest);
    return winner === null ? null : this.prepareDraft(winner);
  }

  /**
   * Criptografa e grava o snapshot atual na chave do dono das respostas. Respostas de visitante que a conta não
   * reconciliou passam antes por `settleGuestAnswers`.
   */
  async save(): Promise<ChecklistLocalAutosaveResult> {
    const accountId = this.checklistState.ownerAccountId;
    const isUnreconciled = accountId !== null && this.hasGuestAnswers;
    if (isUnreconciled && !(await this.settleGuestAnswers(accountId))) {
      return { saved: false, savedAt: null };
    }
    // Chave e conteúdo no mesmo instante: o dono pode mudar durante a cifra.
    const key = this.draftKey(this.checklistState.ownerAccountId);
    const payload = this.buildPayload();
    const saved = await this.writeDraft(key, payload);
    // Gravadas na chave da conta, passam a ser o rascunho dela: a gravação seguinte não as compara consigo mesmas.
    if (saved && isUnreconciled && this.checklistState.ownerAccountId === accountId) {
      this.hasGuestAnswers = false;
    }

    return {
      saved,
      savedAt: saved ? payload.savedAt : null,
    };
  }

  /**
   * Restaura o rascunho local criptografado para o `ChecklistStateService` caso não haja respostas em memória.
   * Remove automaticamente blobs ilegíveis (ex.: rotação de chave de sessão).
   */
  async restore(options?: { readonly force?: boolean }): Promise<ChecklistLocalRestoreResult> {
    if (!options?.force && this.hasAttemptedRestore) {
      return { restored: false, savedAt: null };
    }

    this.hasAttemptedRestore = true;

    if (this.hasAnswersInMemory()) {
      return { restored: false, savedAt: null };
    }

    const owner = this.checklistState.ownerAccountId;
    const clears = this.clearCount;
    let payload: ChecklistEncryptedAutosavePayload | null;
    try {
      payload = await this.readEncryptedDraft();
    } catch {
      // Catálogo da edição indisponível: não apaga o rascunho e libera nova tentativa.
      this.hasAttemptedRestore = false;
      return { restored: false, savedAt: null };
    }
    // O dono mudou (entrada ou saída) ou o rascunho foi apagado durante a leitura: o que foi lido não vale mais.
    if (this.checklistState.ownerAccountId !== owner || this.clearCount !== clears) {
      this.hasAttemptedRestore = false;
      return { restored: false, savedAt: null };
    }
    if (!payload) {
      await this.discardUnreadableDraft(this.draftKey(owner));
      return { restored: false, savedAt: null };
    }

    this.applyToState(payload);

    return {
      restored: true,
      savedAt: payload.savedAt ?? null,
    };
  }

  /**
   * Remove o rascunho do dono atual das respostas; sem dono, o do visitante.
   */
  clear(): void {
    this.clearDraft(this.draftKey(this.checklistState.ownerAccountId));
  }

  /** Remove só o rascunho da conta informada; sem conta, não faz nada (o do visitante fica). */
  clearAccountDraft(accountId: number | null): void {
    if (accountId !== null) {
      this.clearDraft(this.draftKey(accountId));
    }
  }

  /**
   * Apaga o rascunho da conta já reconciliado com ela. O que não decifrou não foi lido e continua guardado.
   */
  clearReconciledDraft(accountId: number | null): void {
    if (accountId !== null && !this.unreadableKeys.has(this.draftKey(accountId))) {
      this.clearDraft(this.draftKey(accountId));
    }
  }

  /**
   * Depois de apagar o preenchimento sem sessão: só solta o dono se não houver rascunho de visitante guardado, para o
   * preenchimento seguinte não o sobrescrever.
   */
  releaseOwner(): void {
    if (this.storage.getLocalRaw(this.draftKey(null)) === null) {
      this.checklistState.ownerAccountId = null;
    }
  }

  /**
   * "Apagar preenchimento" e "Iniciar novo": remove o rascunho do dono atual e o anterior ao escopo, que não
   * pôde ser migrado.
   */
  discardDraft(): void {
    this.hasGuestAnswers = false;
    this.clear();
    this.clearDraft(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY);
  }

  /**
   * Reseta a flag de tentativa de restauração local (usado em limpeza de sessão).
   */
  resetRestoreAttempt(): void {
    this.hasAttemptedRestore = false;
  }

  /** Lê snapshots v1 (sem `formatVersion`), v2 e v3, devolvendo as respostas chaveadas pelo ID legado. */
  private normalizeStoredPayload(
    stored: ChecklistEncryptedAutosavePayload,
  ): ChecklistEncryptedAutosavePayload {
    const raw: unknown =
      stored.formatVersion === ANSWERS_SNAPSHOT_FORMAT_VERSION
        ? { formatVersion: stored.formatVersion, answers: stored.answers }
        : stored.answers;
    return { ...stored, answers: this.answersPayload.parseObject(raw) };
  }

  /** Nome da chave do rascunho de uma conta ou, com `null`, do visitante. */
  private draftKey(ownerId: number | null): string {
    return resolveScopedStorageKey(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, ownerId);
  }

  private decryptDraft(key: string): Promise<ChecklistEncryptedAutosavePayload | null> {
    return this.storageRepository.getEncrypted<ChecklistEncryptedAutosavePayload>(key, 'local');
  }

  /**
   * Conteúdo decifrado do rascunho do escopo. Se o conteúdo declarar outro dono, vai para a chave dele e nada é
   * devolvido.
   */
  private async readStored(
    ownerId: number | null,
  ): Promise<ChecklistEncryptedAutosavePayload | null> {
    const key = this.draftKey(ownerId);
    if (this.storage.getLocalRaw(key) === null) {
      return null;
    }
    const stored = await this.decryptDraft(key);
    if (stored === null) {
      this.unreadableKeys.add(key);
    } else {
      this.unreadableKeys.delete(key);
    }
    if (stored?.ownerAccountId !== undefined && stored.ownerAccountId !== ownerId) {
      await this.moveToOwner(key);
      return null;
    }
    return stored;
  }

  /**
   * Rascunho da conta. Uma falha de decifra é conferida antes de desistir: só o que se confirma ilegível é apagado.
   */
  private async readAccountDraft(
    accountId: number,
  ): Promise<ChecklistEncryptedAutosavePayload | null> {
    const key = this.draftKey(accountId);
    const stored = await this.readStored(accountId);
    if (stored !== null || !this.unreadableKeys.has(key)) {
      return stored;
    }
    await this.discardUnreadableDraft(key);
    return this.readStored(accountId);
  }

  /**
   * Antes de gravar, sem sessão, respostas de visitante que a conta não reconciliou. Não havendo rascunho mais novo
   * dela, podem ir para a chave dela. Havendo, voltam a ser do visitante se não mudaram desde a entrada; alteradas com a
   * conta autenticada, ficam só em memória, para não serem expostas nem passarem por cima do dela. Também não grava se,
   * durante a leitura, o dono mudou ou alguém entrou. `false` = não gravar.
   */
  private async settleGuestAnswers(accountId: number): Promise<boolean> {
    const account = await this.readAccountDraft(accountId);
    if (this.checklistState.ownerAccountId !== accountId || this.scope.userId() !== null) {
      return false;
    }
    const since = toTimestamp(this.guestAnswersSince ?? null) ?? 0;
    if (!this.unreadableKeys.has(this.draftKey(accountId)) && !this.isNewerDraft(account, since)) {
      return true;
    }
    if (this.hasChangedSinceSignIn()) {
      return false;
    }
    this.checklistState.ownerAccountId = null;
    this.hasGuestAnswers = false;
    return true;
  }

  /** `true` quando as respostas de visitante foram alteradas depois que a conta as assumiu. */
  private hasChangedSinceSignIn(): boolean {
    return this.hasGuestAnswers && this.checklistState.lastUpdatedAt() !== this.guestAnswersSince;
  }

  /** Guarda, na chave da conta, a data do rascunho de visitante preterido pelo dela. */
  private setGuestDraftAside(accountId: number, savedAt: string): void {
    this.storageRepository.set(this.declinedKey(accountId), savedAt, undefined, 'local');
  }

  /** `true` enquanto o rascunho do visitante for o mesmo que já perdeu para o da conta. */
  private isSetAside(accountId: number, guest: ChecklistEncryptedAutosavePayload): boolean {
    return (
      this.storageRepository.get<string>(this.declinedKey(accountId), 'local') === guest.savedAt
    );
  }

  private declinedKey(accountId: number): string {
    return resolveScopedStorageKey(CHECKLIST_DECLINED_GUEST_DRAFT_KEY, accountId);
  }

  /** Ativa o catálogo da edição do rascunho e só então normaliza as respostas. */
  private async prepareDraft(
    stored: ChecklistEncryptedAutosavePayload,
  ): Promise<ChecklistEncryptedAutosavePayload> {
    // Edição primeiro: o catálogo certo precisa estar ativo antes do parse, senão as respostas só da Completa se perdem.
    await this.catalog.ensureEditionActive(
      resolveVersionType(stored.versionType) ?? ChecklistVersionType.Minimal,
    );
    return this.normalizeStoredPayload(stored);
  }

  private applyToState(payload: ChecklistEncryptedAutosavePayload): void {
    this.checklistState.restoreFromEncryptedAutosave({
      schemaVersion: payload.schemaVersion,
      formatVersion: payload.formatVersion,
      versionType: payload.versionType,
      answers: payload.answers,
      viewMode: payload.viewMode,
      activeCategoryIndex: payload.activeCategoryIndex,
      activeGroupUid: payload.activeGroupUid ?? null,
      savedAt: payload.savedAt,
    });
  }

  private hasAnswersInMemory(): boolean {
    return Object.keys(this.checklistState.answers()).length > 0;
  }

  /** As respostas em memória no formato de rascunho, datadas pela última alteração delas. */
  private memoryDraft(): ChecklistEncryptedAutosavePayload {
    return {
      schemaVersion: this.checklistState.state().schemaVersion,
      versionType: this.checklistState.versionType(),
      savedAt: this.checklistState.lastUpdatedAt() ?? new Date().toISOString(),
      language: this.i18n.currentLang(),
      viewMode: this.checklistState.savedViewMode() ?? undefined,
      activeCategoryIndex: this.checklistState.activeCategoryIndex(),
      activeGroupUid: this.checklistState.state().activeGroupUid ?? null,
      answers: this.checklistState.answers(),
    };
  }

  /** `true` quando o rascunho tem respostas e é mais recente que o instante informado. */
  private isNewerDraft(draft: ChecklistEncryptedAutosavePayload | null, time: number): boolean {
    return (
      draft !== null &&
      Object.keys(draft.answers).length > 0 &&
      (toTimestamp(draft.savedAt) ?? 0) > time
    );
  }

  /**
   * Sem respostas em memória: o rascunho do visitante passa para a conta, a não ser que o dela seja mais recente ou
   * ele já tenha perdido para ela sem mudar desde então. Devolve o que vale.
   */
  private claimGuestDraft(
    accountId: number,
    account: ChecklistEncryptedAutosavePayload | null,
    guest: ChecklistEncryptedAutosavePayload | null,
  ): ChecklistEncryptedAutosavePayload | null {
    if (
      guest === null ||
      Object.keys(guest.answers).length === 0 ||
      this.unreadableKeys.has(this.draftKey(accountId)) ||
      this.isSetAside(accountId, guest)
    ) {
      return account;
    }
    if (this.isNewerDraft(account, toTimestamp(guest.savedAt) ?? 0)) {
      this.setGuestDraftAside(accountId, guest.savedAt);
      return account;
    }
    const guestKey = this.draftKey(null);
    const raw = this.storage.getLocalRaw(guestKey);
    // Grava o destino e só então remove a origem.
    if (raw !== null && this.copyRaw(this.draftKey(accountId), raw)) {
      this.removeDraft(guestKey);
    }
    return guest;
  }

  /**
   * Respostas de visitante em memória no momento da entrada. Se o rascunho da conta for mais recente, as do visitante
   * ficam guardadas como dele e a memória passa a ter as da conta; senão, passam a ser o rascunho da conta. Um rascunho
   * preterido, restaurado e não alterado, só sai da memória.
   */
  private claimGuestAnswers(
    accountId: number,
    account: ChecklistEncryptedAutosavePayload | null,
    guest: ChecklistEncryptedAutosavePayload | null,
    draft: ChecklistEncryptedAutosavePayload,
    isCurrent: () => boolean,
  ): Promise<ChecklistEncryptedAutosavePayload | null> {
    const memoryTime = toTimestamp(draft.savedAt) ?? 0;
    const guestTime = Math.max(memoryTime, toTimestamp(guest?.savedAt) ?? 0);

    if (
      guest !== null &&
      this.isSetAside(accountId, guest) &&
      toTimestamp(guest.savedAt) === memoryTime
    ) {
      return this.dropSetAsideAnswers(account, draft, isCurrent);
    }
    if (account !== null && this.isNewerDraft(account, guestTime)) {
      return this.swapForAccountDraft(accountId, account, guestTime, draft, isCurrent);
    }
    return this.moveAnswersToAccount(accountId, account, guest, draft);
  }

  /**
   * O rascunho da conta é mais recente: as respostas do visitante ficam guardadas como dele e a memória passa a ter as
   * da conta.
   */
  private async swapForAccountDraft(
    accountId: number,
    account: ChecklistEncryptedAutosavePayload,
    guestTime: number,
    draft: ChecklistEncryptedAutosavePayload,
    isCurrent: () => boolean,
  ): Promise<ChecklistEncryptedAutosavePayload | null> {
    const guestKey = this.draftKey(null);
    // Alteradas desde a entrada ou desde a foto (ex.: importação): não vão ao visitante nem saem da memória.
    const isAccountEdit = (): boolean =>
      this.hasChangedSinceSignIn() || this.checklistState.lastUpdatedAt() !== draft.savedAt;
    if (isAccountEdit()) {
      this.hasGuestAnswers = false;
      return this.memoryDraft();
    }
    const accountDraft = await this.prepareDraft(account);
    if (!isCurrent()) {
      return null;
    }
    if (isAccountEdit()) {
      this.hasGuestAnswers = false;
      return this.memoryDraft();
    }
    const isKept = await this.writeDraft(guestKey, {
      ...this.buildPayload(),
      savedAt: new Date(guestTime).toISOString(),
      ownerAccountId: undefined,
    });
    if (!isCurrent()) {
      return null;
    }
    if (!isKept) {
      // Sem guardar as do visitante, trocar a memória as perderia: a consulta falha e pode ser refeita.
      throw new Error('Guest answers could not be stored.');
    }
    this.setGuestDraftAside(accountId, new Date(guestTime).toISOString());
    // Alteradas durante a cifra: o visitante fica com a cópia anterior e a memória não é trocada.
    if (isAccountEdit()) {
      this.hasGuestAnswers = false;
      return this.memoryDraft();
    }
    this.checklistState.resetAnswersInMemory();
    this.applyToState(accountDraft);
    this.hasGuestAnswers = false;
    return accountDraft;
  }

  /** As respostas em memória passam a ser o rascunho da conta, a não ser que o dela não tenha sido lido. */
  private async moveAnswersToAccount(
    accountId: number,
    account: ChecklistEncryptedAutosavePayload | null,
    guest: ChecklistEncryptedAutosavePayload | null,
    draft: ChecklistEncryptedAutosavePayload,
  ): Promise<ChecklistEncryptedAutosavePayload> {
    const guestKey = this.draftKey(null);
    if (this.unreadableKeys.has(this.draftKey(accountId))) {
      return draft;
    }
    if (account === null && guest === null) {
      this.hasGuestAnswers = false;
      return draft;
    }
    const guestRaw = this.storage.getLocalRaw(guestKey);
    if (await this.writeDraft(this.draftKey(accountId), this.buildPayload())) {
      if (guest !== null && this.storage.getLocalRaw(guestKey) === guestRaw) {
        this.removeDraft(guestKey);
      }
      this.hasGuestAnswers = false;
    }
    return draft;
  }

  /**
   * A memória passa a ter só os dados da conta: nada do rascunho preterido segue para ela. O que mudou desde a foto
   * (`draft`), como uma importação durante a consulta, fica e passa a ser o que a conta reconcilia.
   */
  private async dropSetAsideAnswers(
    account: ChecklistEncryptedAutosavePayload | null,
    draft: ChecklistEncryptedAutosavePayload,
    isCurrent: () => boolean,
  ): Promise<ChecklistEncryptedAutosavePayload | null> {
    const accountDraft = account === null ? null : await this.prepareDraft(account);
    if (!isCurrent()) {
      return null;
    }
    if (this.checklistState.lastUpdatedAt() !== draft.savedAt) {
      this.hasGuestAnswers = false;
      return this.memoryDraft();
    }
    this.checklistState.resetAnswersInMemory();
    this.checklistState.reloadNavigationForScope();
    if (accountDraft !== null) {
      this.applyToState(accountDraft);
    }
    this.hasGuestAnswers = false;
    return accountDraft;
  }

  /**
   * Cifra e grava. A gravação é descartada se, durante a cifra, a chave foi apagada ou recebeu algo pedido depois, ou
   * se a conta dona foi excluída.
   */
  private writeDraft(key: string, payload: ChecklistEncryptedAutosavePayload): Promise<boolean> {
    const sequence = ++this.writeSequence;
    const ownerId = payload.ownerAccountId;
    const canWrite = (): boolean => {
      if (
        sequence <= (this.supersededUpTo.get(key) ?? 0) ||
        (ownerId !== undefined && this.scope.isPurged(ownerId))
      ) {
        return false;
      }
      this.supersededUpTo.set(key, sequence);
      this.unreadableKeys.delete(key);
      return true;
    };
    return this.storageRepository.setEncrypted(key, payload, { canWrite }, 'local');
  }

  /** Grava o envelope já cifrado de outra chave; gravações pendentes mais antigas do destino são descartadas. */
  private copyRaw(key: string, raw: string): boolean {
    if (!this.storage.setLocalRaw(key, raw)) {
      return false;
    }
    this.unreadableKeys.delete(key);
    this.supersededUpTo.set(key, ++this.writeSequence);
    return true;
  }

  private removeDraft(key: string): void {
    this.unreadableKeys.delete(key);
    this.supersededUpTo.set(key, ++this.writeSequence);
    this.storageRepository.remove(key, 'local');
  }

  private clearDraft(key: string): void {
    this.clearCount += 1;
    this.removeDraft(key);
  }

  /**
   * Move o envelope para a chave do dono declarado no conteúdo (sem dono, a do visitante); no destino vale o
   * `savedAt` mais novo. Ilegível ou com falha de escrita, a origem fica como está.
   */
  private async moveToOwner(sourceKey: string): Promise<void> {
    const raw = this.storage.getLocalRaw(sourceKey);
    if (raw === null) {
      return;
    }
    const source = await this.decryptDraft(sourceKey);
    if (!source) {
      return;
    }
    const ownerId = isStorageUserId(source.ownerAccountId) ? source.ownerAccountId : null;
    const targetKey = this.draftKey(ownerId);
    const targetMark = this.supersededUpTo.get(targetKey);
    const target =
      this.storage.getLocalRaw(targetKey) === null ? null : await this.decryptDraft(targetKey);
    // Algo mudou durante a leitura: fica para a próxima tentativa.
    if (
      this.storage.getLocalRaw(sourceKey) !== raw ||
      this.supersededUpTo.get(targetKey) !== targetMark
    ) {
      return;
    }
    const isPurgedOwner = ownerId !== null && this.scope.isPurged(ownerId);
    const isNewer =
      target === null || (toTimestamp(source.savedAt) ?? 0) > (toTimestamp(target.savedAt) ?? 0);
    if (!isPurgedOwner && isNewer && !this.copyRaw(targetKey, raw)) {
      return;
    }
    this.removeDraft(sourceKey);
  }

  /** Apaga o rascunho que a chave atual do navegador não decifra; sem acesso à chave, nada é apagado. */
  private async discardUnreadableDraft(key: string): Promise<void> {
    const raw = this.storage.getLocalRaw(key);
    if (raw === null || !this.crypto.isSupported()) {
      return;
    }
    try {
      await this.crypto.getOrInitializeSessionKey();
    } catch {
      return;
    }
    if ((await this.decryptDraft(key)) === null && this.storage.getLocalRaw(key) === raw) {
      this.clearDraft(key);
    }
  }

  private async runLegacyMigration(): Promise<boolean> {
    const isReEncrypted = this.crypto.hasLegacySessionKey()
      ? await this.executeLegacyMigration()
      : false;
    await this.moveToOwner(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY);
    return isReEncrypted;
  }

  /**
   * Recifra o rascunho gravado com a chave legada de `sessionStorage` usando a nova chave e descarta a antiga.
   * A chave antiga só é descartada quando nenhum rascunho depende dela. Devolve `false` quando não há o que migrar ou a
   * migração falha.
   */
  private async executeLegacyMigration(): Promise<boolean> {
    const legacyKey = await this.crypto.importLegacySessionKey();
    if (this.storage.getLocalRaw(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY) === null) {
      this.crypto.clearLegacySessionKey();
      return false;
    }
    if (!legacyKey) {
      return false;
    }

    try {
      const envelope = this.storageRepository.get<unknown>(
        CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
        'local',
      );
      if (!this.isEncryptedEnvelopeRecord(envelope)) {
        this.crypto.clearLegacySessionKey();
        return false;
      }

      const decryptedJson = await this.crypto.decrypt(envelope.payload, legacyKey);
      const parsed = JSON.parse(decryptedJson) as ChecklistEncryptedAutosavePayload;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        this.crypto.clearLegacySessionKey();
        return false;
      }

      const reEncrypted = await this.writeDraft(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, parsed);
      if (reEncrypted) {
        this.crypto.clearLegacySessionKey();
      }
      return reEncrypted;
    } catch {
      // Não decifra com a chave antiga: o conteúdo não depende dela.
      this.crypto.clearLegacySessionKey();
      return false;
    }
  }

  /** Type guard do envelope cifrado gravado no armazenamento (`payload` não vazio). */
  private isEncryptedEnvelopeRecord(value: unknown): value is { readonly payload: string } {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return false;
    }
    const record = value as Record<string, unknown>;
    return (
      record['__kcmEncryptedEnvelope'] === true &&
      typeof record['payload'] === 'string' &&
      record['payload'].length > 0
    );
  }

  /** Chave da preferência no escopo ativo, depois de mover a chave sem sufixo para o visitante. */
  private enabledKey(): string {
    this.maintenance.migrateLegacyKey(CHECKLIST_AUTOSAVE_ENABLED_KEY, null);
    return resolveScopedStorageKey(CHECKLIST_AUTOSAVE_ENABLED_KEY, this.scope.preferenceUserId());
  }

  /** Lê a preferência persistida; só `false` explícito desabilita. */
  private readInitialEnabled(): boolean {
    const stored = this.storageRepository.get<boolean | string>(this.enabledKey(), 'local');
    return stored !== false && stored !== 'false';
  }
}
