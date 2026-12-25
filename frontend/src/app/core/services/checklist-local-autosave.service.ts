import { inject, Injectable, signal } from '@angular/core';
import {
  AnswersFormatVersion,
  ChecklistVersionType,
  ChecklistViewMode,
  ItemResponseValue,
  SupportedLanguage,
} from '../models';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { resolveVersionType } from '../utils/checklist-version.helper';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistStateService } from './checklist-state.service';
import { CryptoService } from './crypto.service';
import { I18nService } from './i18n.service';

/** Chave de `localStorage` do snapshot cifrado do autosave local. */
export const CHECKLIST_ENCRYPTED_AUTOSAVE_KEY = 'kcm_checklist_autosave_enc_v1';
/** Chave de `localStorage` da preferência (booleana) do autosave local. */
export const CHECKLIST_AUTOSAVE_ENABLED_KEY = 'kcm_checklist_autosave_enabled_v1';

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
   * Migra de forma transparente o rascunho cifrado com a chave legada (`sessionStorage`)
   * para a nova chave não extraível armazenada em IndexedDB e remove a chave antiga.
   */
  migrateLegacyDraftIfNeeded(): Promise<boolean> {
    if (!this.crypto.hasLegacySessionKey()) {
      return Promise.resolve(false);
    }

    this.legacyMigrationPromise ??= this.executeLegacyMigration().finally(() => {
      this.legacyMigrationPromise = null;
    });

    return this.legacyMigrationPromise;
  }

  /**
   * Habilita ou desabilita o salvamento automático local e persiste a preferência.
   */
  setEnabled(enabled: boolean): void {
    this.enabledSignal.set(enabled);
    this.storageRepository.set(CHECKLIST_AUTOSAVE_ENABLED_KEY, enabled, undefined, 'local');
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
   * Verifica se existe algum rascunho local armazenado no `localStorage`.
   */
  hasStoredDraft(): boolean {
    return this.storageRepository.keys('local').includes(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY);
  }

  /**
   * Descriptografa e retorna o rascunho armazenado no `localStorage`, quando legível.
   * Executa migração transparente da chave legada de `sessionStorage`, se presente.
   */
  async readEncryptedDraft(): Promise<ChecklistEncryptedAutosavePayload | null> {
    if (!this.hasStoredDraft()) {
      this.crypto.clearLegacySessionKey();
      return null;
    }

    await this.migrateLegacyDraftIfNeeded();

    const stored = await this.storageRepository.getEncrypted<ChecklistEncryptedAutosavePayload>(
      CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
      'local',
    );
    if (!stored) {
      return null;
    }
    const owner = this.checklistState.ownerAccountId;
    if (stored.ownerAccountId !== undefined && owner !== null && stored.ownerAccountId !== owner) {
      // Rascunho de outra conta: descartado antes de chegar à memória, à comparação ou ao envio.
      this.clear();
      return null;
    }
    // Edição primeiro: o catálogo certo precisa estar ativo antes do parse, senão as respostas só da Completa se perdem.
    await this.catalog.ensureEditionActive(
      resolveVersionType(stored.versionType) ?? ChecklistVersionType.Minimal,
    );
    return this.normalizeStoredPayload(stored);
  }

  /**
   * Criptografa e grava o snapshot atual no `localStorage`.
   */
  async save(): Promise<ChecklistLocalAutosaveResult> {
    const payload = this.buildPayload();
    const saved = await this.storageRepository.setEncrypted(
      CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
      payload,
      undefined,
      'local',
    );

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

    if (Object.keys(this.checklistState.answers()).length > 0) {
      return { restored: false, savedAt: null };
    }

    let payload: ChecklistEncryptedAutosavePayload | null;
    try {
      payload = await this.readEncryptedDraft();
    } catch {
      // Catálogo da edição indisponível: não apaga o rascunho e libera nova tentativa.
      this.hasAttemptedRestore = false;
      return { restored: false, savedAt: null };
    }
    if (!payload) {
      if (this.hasStoredDraft()) {
        this.clear();
      }
      return { restored: false, savedAt: null };
    }

    // O visitante que reabre o rascunho de uma sessão expirada mantém o dono dele.
    this.checklistState.ownerAccountId =
      payload.ownerAccountId ?? this.checklistState.ownerAccountId;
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

    return {
      restored: true,
      savedAt: payload.savedAt ?? null,
    };
  }

  /**
   * Remove o snapshot criptografado do `localStorage`.
   */
  clear(): void {
    this.storageRepository.remove(CHECKLIST_ENCRYPTED_AUTOSAVE_KEY, 'local');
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

  /**
   * Recifra o rascunho gravado com a chave legada de `sessionStorage` usando a nova chave e descarta a antiga.
   * Devolve `false` quando não há o que migrar ou a migração falha.
   */
  private async executeLegacyMigration(): Promise<boolean> {
    const legacyKey = await this.crypto.importLegacySessionKey();
    if (!legacyKey) {
      this.crypto.clearLegacySessionKey();
      return false;
    }

    if (!this.hasStoredDraft()) {
      this.crypto.clearLegacySessionKey();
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

      const reEncrypted = await this.storageRepository.setEncrypted(
        CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
        parsed,
        undefined,
        'local',
      );
      this.crypto.clearLegacySessionKey();
      return reEncrypted;
    } catch {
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

  /** Lê a preferência persistida; só `false` explícito desabilita. */
  private readInitialEnabled(): boolean {
    const stored = this.storageRepository.get<boolean | string>(
      CHECKLIST_AUTOSAVE_ENABLED_KEY,
      'local',
    );
    return stored !== false && stored !== 'false';
  }
}
