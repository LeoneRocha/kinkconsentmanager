import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, take } from 'rxjs';
import {
  ChecklistShareDto,
  CloudChecklistDto,
  GenerateChecklistShareRequest,
  ItemResponseValue,
  UpdateChecklistShareMetadataRequest,
  UpsertCloudChecklistRequest,
} from '../models';
import { ChecklistVersionType } from '../models/enums/checklist-version-type';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import {
  CHECKLIST_FILLABLE_VERSIONS,
  isFillableVersion,
  resolveVersionType,
} from '../utils/checklist-version.helper';
import { toTimestamp } from '../utils/checklist-view-mode.helper';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistCloudApiService } from './checklist-cloud-api.service';
import {
  ChecklistEncryptedAutosavePayload,
  ChecklistLocalAutosaveService,
} from './checklist-local-autosave.service';
import { ChecklistStateService, hasAnswerContent } from './checklist-state.service';
import { I18nService } from './i18n.service';
import { TelemetryService } from './telemetry.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';

/** Chave de `localStorage` da preferência (booleana) do autosave on-line. */
export const CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY = 'kcm_checklist_online_autosave_enabled_v1';

/** Resultado de `save`: se gravou, a data efetiva e se as respostas foram recarregadas da nuvem após conflito. */
export interface ChecklistCloudSaveResult {
  readonly saved: boolean;
  readonly savedAt: string | null;
  readonly reloadedFromCloud?: boolean;
}

/** Resultado de `restore`: se havia respostas restauradas e a data do registro usado. */
export interface ChecklistCloudRestoreResult {
  readonly restored: boolean;
  readonly savedAt: string | null;
}

/**
 * Serviço dedicado à persistência on-line do checklist na tabela `kink_consent."UserKinkCheclists"`
 * via `ChecklistCloudApiService`, gerenciando concorrência otimista (`409`), reconciliação no login e remoção remota.
 * Nunca grava respostas de usuários autenticados em `localStorage`.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistCloudAutosaveService {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly fillableVersions = inject(CHECKLIST_FILLABLE_VERSIONS);
  private readonly answersPayload = inject(ChecklistAnswersPayloadService);
  private readonly catalog = inject(ChecklistCatalogService);
  private readonly i18n = inject(I18nService);
  private readonly cloudApi = inject(ChecklistCloudApiService);
  private readonly localAutosave = inject(ChecklistLocalAutosaveService);
  private readonly storageRepository = inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly telemetry = inject(TelemetryService);

  /** Preferência do usuário pelo autosave on-line; ligada por padrão. */
  private readonly enabledSignal = signal<boolean>(this.readInitialEnabled());
  /** Versão remota conhecida, enviada como `expectedVersion` para a concorrência otimista. */
  private readonly remoteVersionSignal = signal<number | null>(null);
  /** Indica falha na última operação de sincronização. */
  private readonly syncErrorSignal = signal<boolean>(false);
  /** Evita repetir o aviso de edição não suportada a cada autosave na mesma sessão. */
  private hasWarnedUnsupportedVersion = false;
  /** Indica restauração em andamento. */
  private readonly isRestoringSignal = signal<boolean>(false);
  /** Indica que o servidor marcou o checklist como concluído. */
  private readonly isServerCompletedSignal = signal<boolean>(false);
  /** Indica compartilhamento ativo. */
  private readonly isShareEnabledSignal = signal<boolean>(false);
  /** Token do link de compartilhamento ativo, ou `null`. */
  private readonly shareTokenSignal = signal<string | null>(null);
  /** Data UTC em que o link foi gerado. */
  private readonly sharedAtUtcSignal = signal<string | null>(null);
  /** Rótulo do link de compartilhamento. */
  private readonly shareLabelSignal = signal<string | null>(null);
  /** Data UTC de expiração do link. */
  private readonly shareExpiresAtUtcSignal = signal<string | null>(null);
  /** Indica se o plano permite editar rótulo e expiração do link. */
  private readonly canEditShareMetadataSignal = signal<boolean>(false);
  /** Indica se o link compartilha também o perfil. */
  private readonly shareIncludeProfileSignal = signal<boolean>(false);

  /** Evita repetir a restauração na mesma sessão, salvo quando forçada. */
  private hasAttemptedRestore = false;
  /** Restauração em curso, reaproveitada por chamadas concorrentes. */
  private restoreInFlightPromise: Promise<ChecklistCloudRestoreResult> | null = null;

  /** Autosave on-line habilitado (somente leitura). */
  readonly isEnabled = this.enabledSignal.asReadonly();
  /** Versão remota do registro (somente leitura). */
  readonly remoteVersion = this.remoteVersionSignal.asReadonly();
  /** Indica erro de sincronização (somente leitura). */
  readonly syncError = this.syncErrorSignal.asReadonly();
  /** Indica restauração em andamento (somente leitura). */
  readonly isRestoring = this.isRestoringSignal.asReadonly();
  /** Indica checklist concluído no servidor (somente leitura). */
  readonly isServerCompleted = this.isServerCompletedSignal.asReadonly();
  /** Indica compartilhamento ativo (somente leitura). */
  readonly isShareEnabled = this.isShareEnabledSignal.asReadonly();
  /** Token do link ativo (somente leitura). */
  readonly shareToken = this.shareTokenSignal.asReadonly();
  /** Data UTC do compartilhamento (somente leitura). */
  readonly sharedAtUtc = this.sharedAtUtcSignal.asReadonly();
  /** Rótulo do link (somente leitura). */
  readonly shareLabel = this.shareLabelSignal.asReadonly();
  /** Expiração do link (somente leitura). */
  readonly shareExpiresAtUtc = this.shareExpiresAtUtcSignal.asReadonly();
  /** Indica se rótulo e expiração podem ser editados (somente leitura). */
  readonly canEditShareMetadata = this.canEditShareMetadataSignal.asReadonly();
  /** Indica se o link inclui o perfil (somente leitura). */
  readonly shareIncludeProfile = this.shareIncludeProfileSignal.asReadonly();

  /**
   * Habilita ou desabilita o salvamento automático on-line e persiste apenas a preferência booleana do usuário.
   */
  setEnabled(enabled: boolean): void {
    this.enabledSignal.set(enabled);
    this.storageRepository.set(CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY, enabled, undefined, 'local');
  }

  /**
   * Envia o preenchimento atual para `PUT /api/v1/checklists/current` com concorrência otimista.
   */
  async save(options?: { readonly forceOverwrite?: boolean }): Promise<ChecklistCloudSaveResult> {
    const expectedVersion = options?.forceOverwrite ? null : this.remoteVersionSignal();

    try {
      return await this.uploadPayloadToCloud(expectedVersion);
    } catch (error: unknown) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        const sameAnswersResult = await this.resolveSameAnswersConflict();
        if (sameAnswersResult !== null) {
          return sameAnswersResult;
        }

        const useOnline = await this.promptSyncConflictChoice();
        if (useOnline) {
          const reloadedAt = await this.reloadRemoteChecklist();
          return { saved: false, savedAt: reloadedAt, reloadedFromCloud: true };
        }

        try {
          return await this.uploadPayloadToCloud(null);
        } catch {
          this.syncErrorSignal.set(true);
          return { saved: false, savedAt: null };
        }
      }

      this.syncErrorSignal.set(true);
      return { saved: false, savedAt: null };
    }
  }

  /**
   * `409` sem divergência de respostas (só a versão ou o modo mudaram em outro aparelho): adota a versão remota sem
   * diálogo, vale o modo mais recente e, só se o local for o mais novo, reenvia uma única vez com a versão nova.
   * Devolve `null` quando as respostas diferem ou o remoto não pôde ser lido, para o chamador perguntar ao usuário.
   */
  private async resolveSameAnswersConflict(): Promise<ChecklistCloudSaveResult | null> {
    let remote: CloudChecklistDto | null;
    let remoteAnswers: Record<string, ItemResponseValue>;
    try {
      remote = await firstValueFrom(this.cloudApi.getCurrentChecklist());
      const edition = this.checklistState.versionType();
      if (
        !remote ||
        (resolveVersionType(remote.versionType) ?? ChecklistVersionType.Minimal) !== edition
      ) {
        return null;
      }
      await this.ensureEditionActive(remote.versionType);
      remoteAnswers = this.answersPayload.parse(remote.answersJson);
    } catch {
      return null;
    }

    if (!this.hasSameAnswers(this.checklistState.answers(), remoteAnswers)) {
      return null;
    }

    this.remoteVersionSignal.set(remote.version);
    this.applyShareState(remote);
    this.syncErrorSignal.set(false);
    this.applyRemoteViewMode(remote, remoteAnswers);

    if (!this.isLocalViewModeNewer(remote)) {
      return { saved: true, savedAt: remote.updatedAt || remote.clientUpdatedAtUtc || null };
    }

    try {
      return await this.uploadPayloadToCloud(remote.version);
    } catch {
      this.syncErrorSignal.set(true);
      return { saved: false, savedAt: null };
    }
  }

  /** Compara o conteúdo das respostas, ignorando ordem, forma, UIDs derivados e o modo de preenchimento. */
  private hasSameAnswers(
    local: Readonly<Record<string, ItemResponseValue>>,
    remote: Readonly<Record<string, ItemResponseValue>>,
  ): boolean {
    return (
      JSON.stringify(this.answersPayload.canonicalize(local)) ===
      JSON.stringify(this.answersPayload.canonicalize(remote))
    );
  }

  /** Indica se o modo escolhido neste aparelho é mais recente que o salvo na conta. */
  private isLocalViewModeNewer(remote: CloudChecklistDto): boolean {
    const localTime = toTimestamp(this.checklistState.viewModePreference()?.updatedAt);
    const remoteTime = toTimestamp(this.answersPayload.readViewMode(remote.answersJson)?.updatedAt);
    return localTime !== null && (remoteTime === null || localTime > remoteTime);
  }

  /**
   * Hidrata as respostas da nuvem (`GET /api/v1/checklists/current`), migrando eventual rascunho
   * anônimo quando o banco está vazio ou solicitando escolha em caso de divergência.
   */
  async restore(options?: { readonly force?: boolean }): Promise<ChecklistCloudRestoreResult> {
    if (options?.force) {
      this.hasAttemptedRestore = false;
    }

    if (this.restoreInFlightPromise) {
      return this.restoreInFlightPromise;
    }

    if (this.hasAttemptedRestore) {
      const hasAnswers = Object.keys(this.checklistState.answers()).length > 0;
      return {
        restored: hasAnswers,
        savedAt: this.checklistState.lastUpdatedAt(),
      };
    }

    this.restoreInFlightPromise = this.executeRestore().finally(() => {
      this.restoreInFlightPromise = null;
    });

    return this.restoreInFlightPromise;
  }

  /**
   * Exclui de forma idempotente o registro remoto em `DELETE /api/v1/checklists/current`.
   */
  async deleteRemote(): Promise<boolean> {
    try {
      await firstValueFrom(this.cloudApi.deleteCurrentChecklist());
      this.remoteVersionSignal.set(null);
      this.syncErrorSignal.set(false);
      this.clearShareState();
      return true;
    } catch {
      this.syncErrorSignal.set(true);
      return false;
    }
  }

  /**
   * Gera ou regenera o token de compartilhamento on-line e sincroniza os sinais locais.
   */
  async generateShareToken(
    regenerate = false,
    options?: Pick<
      GenerateChecklistShareRequest,
      'expiresPreset' | 'expiresAtUtc' | 'includeProfile'
    >,
  ): Promise<boolean> {
    try {
      const share = await firstValueFrom(this.cloudApi.generateShareToken(regenerate, options));
      this.isServerCompletedSignal.set(true);
      this.applyShareDto(share);
      this.syncErrorSignal.set(false);
      return true;
    } catch {
      this.syncErrorSignal.set(true);
      return false;
    }
  }

  /**
   * Atualiza rótulo/expiração do link ativo (plano pago).
   */
  async updateShareMetadata(payload: UpdateChecklistShareMetadataRequest): Promise<boolean> {
    try {
      const share = await firstValueFrom(this.cloudApi.updateShareMetadata(payload));
      this.applyShareDto(share);
      this.syncErrorSignal.set(false);
      return true;
    } catch {
      this.syncErrorSignal.set(true);
      return false;
    }
  }

  /**
   * Revoga o compartilhamento on-line e limpa os sinais locais de token.
   */
  async revokeShareToken(): Promise<boolean> {
    try {
      await firstValueFrom(this.cloudApi.revokeShareToken());
      this.isShareEnabledSignal.set(false);
      this.shareTokenSignal.set(null);
      this.sharedAtUtcSignal.set(null);
      this.shareLabelSignal.set(null);
      this.shareExpiresAtUtcSignal.set(null);
      this.shareIncludeProfileSignal.set(false);
      this.syncErrorSignal.set(false);
      return true;
    } catch {
      this.syncErrorSignal.set(true);
      return false;
    }
  }

  /**
   * Limpa o estado de sincronização remota ao encerrar a sessão autenticada.
   */
  resetSessionState(): void {
    this.remoteVersionSignal.set(null);
    this.syncErrorSignal.set(false);
    this.isRestoringSignal.set(false);
    this.hasAttemptedRestore = false;
    this.clearShareState();
  }

  /**
   * Busca o registro remoto e o rascunho anônimo pendente em paralelo e delega a reconciliação.
   * Em falha, libera nova tentativa e devolve resultado vazio.
   */
  private async executeRestore(): Promise<ChecklistCloudRestoreResult> {
    this.hasAttemptedRestore = true;
    this.isRestoringSignal.set(true);

    try {
      const remotePromise = firstValueFrom(this.cloudApi.getCurrentChecklist());
      const localDraft = await this.readPendingAnonymousDraft();
      const remote = await remotePromise;

      if (!remote) {
        return await this.handleMissingRemoteChecklist(localDraft);
      }

      return await this.reconcileRemoteChecklist(remote, localDraft);
    } catch {
      this.hasAttemptedRestore = false;
      return { restored: false, savedAt: null };
    } finally {
      this.isRestoringSignal.set(false);
    }
  }

  /** Sem registro remoto: envia o rascunho local, quando há respostas, ou cria o primeiro checklist. */
  private async handleMissingRemoteChecklist(
    localDraft: ChecklistEncryptedAutosavePayload | null,
  ): Promise<ChecklistCloudRestoreResult> {
    if (localDraft && Object.keys(localDraft.answers).length > 0) {
      await this.ensureDraftAppliedToState(localDraft);
      const uploadResult = await this.uploadPayloadToCloud(null);
      if (uploadResult.saved) {
        this.localAutosave.clear();
        return { restored: true, savedAt: uploadResult.savedAt };
      }
      return { restored: false, savedAt: null };
    }

    this.localAutosave.clear();
    this.remoteVersionSignal.set(null);
    this.clearShareState();
    return await this.createFirstChecklistWithPrefill();
  }

  /**
   * Primeiro checklist logado: o POST cria o registro e devolve respostas `prefilled` do perfil (D-14/D-16).
   * Qualquer falha segue sem pré-preenchimento e sem bloquear o usuário.
   */
  private async createFirstChecklistWithPrefill(): Promise<ChecklistCloudRestoreResult> {
    try {
      const created = await firstValueFrom(this.cloudApi.startNewChecklist());
      await this.ensureEditionActive(created.versionType);
      const prefilled = this.answersPayload.parse(created.answersJson);
      this.checklistState.applyPrefill(prefilled);
      this.remoteVersionSignal.set(created.version);
      this.applyShareState(created);
      return { restored: false, savedAt: null };
    } catch {
      return { restored: false, savedAt: null };
    }
  }

  /** Compara o registro remoto com o rascunho local e só abre o diálogo de conflito quando o conteúdo diverge. */
  private async reconcileRemoteChecklist(
    remote: CloudChecklistDto,
    localDraft: ChecklistEncryptedAutosavePayload | null,
  ): Promise<ChecklistCloudRestoreResult> {
    // Edição primeiro: o catálogo certo precisa estar ativo antes do parse, senão as respostas só da Completa se perdem.
    await this.ensureEditionActive(remote.versionType);
    this.adoptHigherRemoteEdition(remote);
    const remoteAnswers = this.answersPayload.parse(remote.answersJson);
    const remoteTimestamp = remote.updatedAt || remote.clientUpdatedAtUtc;

    if (!localDraft || Object.keys(localDraft.answers).length === 0) {
      return this.restoreFromRemoteOnly(remote, remoteAnswers, remoteTimestamp);
    }

    // Só conflito real de conteúdo abre o diálogo: a comparação ignora forma (v1/v2) e UIDs derivados.
    if (this.hasSameAnswers(localDraft.answers, remoteAnswers)) {
      return this.adoptRemoteVersionWhenEqual(remote, remoteTimestamp);
    }

    return await this.resolveConflict(remote, remoteAnswers, localDraft, remoteTimestamp);
  }

  /**
   * Servidor já na edição maior (ex.: a subida gravou, mas a resposta se perdeu e o app voltou à Mínima): o state adota a
   * edição do servidor antes de qualquer comparação ou envio, para nunca mandar um PUT que rebaixa a edição.
   */
  private adoptHigherRemoteEdition(remote: CloudChecklistDto): void {
    const remoteEdition = resolveVersionType(remote.versionType);
    if (remoteEdition !== null && remoteEdition > this.checklistState.versionType()) {
      this.checklistState.setVersionType(remoteEdition);
      const schema = this.catalog.current();
      if (
        schema !== null &&
        (schema.versionType ?? ChecklistVersionType.Minimal) === remoteEdition
      ) {
        this.checklistState.initializeSchema(schema);
      }
    }
  }

  /** Aplica o registro remoto quando não há rascunho local relevante e limpa o autosave local. */
  private restoreFromRemoteOnly(
    remote: CloudChecklistDto,
    remoteAnswers: Readonly<Record<string, ItemResponseValue>>,
    remoteTimestamp: string | null | undefined,
  ): ChecklistCloudRestoreResult {
    this.applyRemoteChecklist(remote, remoteAnswers);
    this.localAutosave.clear();
    return {
      restored: Object.keys(remoteAnswers).length > 0,
      savedAt: remoteTimestamp ?? null,
    };
  }

  /** Adota a versão remota quando local e remoto têm o mesmo conteúdo, sem sobrescrever respostas. */
  private adoptRemoteVersionWhenEqual(
    remote: CloudChecklistDto,
    remoteTimestamp: string | null | undefined,
  ): ChecklistCloudRestoreResult {
    this.remoteVersionSignal.set(remote.version);
    this.syncErrorSignal.set(false);
    this.applyShareState(remote);
    this.applyRemoteViewMode(remote, this.answersPayload.parse(remote.answersJson));
    this.localAutosave.clear();
    return {
      restored: true,
      savedAt: remoteTimestamp ?? null,
    };
  }

  /** Pergunta qual versão manter: aplica a remota ou envia a local com a versão remota esperada. */
  private async resolveConflict(
    remote: CloudChecklistDto,
    remoteAnswers: Readonly<Record<string, ItemResponseValue>>,
    localDraft: ChecklistEncryptedAutosavePayload,
    remoteTimestamp: string | null | undefined,
  ): Promise<ChecklistCloudRestoreResult> {
    const useOnline = await this.promptSyncConflictChoice();
    let finalSavedAt: string | null = remoteTimestamp ?? null;

    if (useOnline) {
      await this.ensureEditionActive(remote.versionType);
      this.applyRemoteChecklist(remote, remoteAnswers);
    } else {
      await this.ensureDraftAppliedToState(localDraft);
      // Antes do envio, para o PUT já levar o modo mais recente.
      this.applyRemoteViewMode(remote, remoteAnswers);
      const uploadResult = await this.uploadPayloadToCloud(remote.version);
      if (!uploadResult.saved) {
        // Envio bloqueado ou falho: o rascunho local não subiu e deve continuar guardado.
        return {
          restored: Object.keys(this.checklistState.answers()).length > 0,
          savedAt: null,
        };
      }
      finalSavedAt = uploadResult.savedAt;
    }

    this.localAutosave.clear();
    return {
      restored: Object.keys(this.checklistState.answers()).length > 0,
      savedAt: finalSavedAt,
    };
  }

  /** Envia o snapshot atual ao servidor e atualiza versão remota e estado de compartilhamento com a resposta. */
  private async uploadPayloadToCloud(
    expectedVersion: number | null,
  ): Promise<ChecklistCloudSaveResult> {
    const result = await this.putCurrentChecklist(expectedVersion);
    if (result === null) {
      return { saved: false, savedAt: null };
    }
    return { saved: true, savedAt: result.savedAt };
  }

  /**
   * Subida de edição (Mínima para Completa): envia o PUT com `versionType` e a `expectedVersion` conhecida, sem o diálogo
   * de conflito. Devolve o registro salvo (com as respostas que o servidor pré-preencheu) ou `null` em qualquer falha
   * (409, 400, rede ou envio bloqueado), para o chamador reverter.
   */
  async upgradeEditionOnCloud(): Promise<CloudChecklistDto | null> {
    try {
      const result = await this.putCurrentChecklist(this.remoteVersionSignal());
      return result?.dto ?? null;
    } catch {
      return null;
    }
  }

  /** PUT do snapshot atual; `null` quando o envio é bloqueado (edição sem suporte ou sem catálogo da edição ativo). */
  private async putCurrentChecklist(
    expectedVersion: number | null,
  ): Promise<{ readonly dto: CloudChecklistDto; readonly savedAt: string } | null> {
    if (!this.checklistState.isVersionSupported()) {
      // Edição sem catálogo neste app: não envia o PUT (geraria 400 Downgrade) e não marca erro de sincronização.
      this.warnWhenVersionUnsupported();
      return null;
    }
    const draft = this.checklistState.exportDraftSnapshot(this.i18n.currentLang());
    const answersJson = await this.buildAnswersJson(draft.answers);
    if (answersJson === null) {
      // Fora da Mínima, sem o catálogo da edição ativo: não envia (o v1 legado apagaria respostas em silêncio).
      this.syncErrorSignal.set(true);
      return null;
    }
    const request: UpsertCloudChecklistRequest = {
      schemaVersion: draft.schemaVersion,
      versionType: this.checklistState.versionType(),
      language: draft.language,
      answersJson,
      clientUpdatedAtUtc: new Date().toISOString(),
      expectedVersion,
    };

    const savedDto = await firstValueFrom(this.cloudApi.upsertCurrentChecklist(request));
    const savedAt = savedDto.updatedAt || savedDto.clientUpdatedAtUtc || request.clientUpdatedAtUtc;
    this.remoteVersionSignal.set(savedDto.version);
    this.applyShareState(savedDto);
    this.syncErrorSignal.set(false);
    return { dto: savedDto, savedAt };
  }

  /**
   * Monta o `answersJson` do PUT sem nunca apagar respostas em silêncio; devolve `null` (bloqueio) fora da Mínima sem o catálogo da edição. Sem catálogo carregado o v2
   * sairia vazio, então se aguarda o carregamento; se ele falhar, vai o mapa legado (v1), que a API aceita.
   * Com catálogo, entradas sem UID são descartadas pelo `serialize`; só a contagem é registrada.
   */
  private async buildAnswersJson(
    answers: Readonly<Record<string, ItemResponseValue>>,
  ): Promise<string | null> {
    if (Object.keys(answers).length === 0) {
      return this.withCurrentViewMode(this.serializeAnswers(answers));
    }
    const versionType = this.checklistState.versionType();
    if (!this.catalog.isEditionReady(versionType)) {
      try {
        await this.catalog.ensureEditionActive(versionType);
      } catch {
        // Falha no carregamento: mínima cai no formato legado; as demais edições bloqueiam o envio.
      }
    }
    const current = this.catalog.current();
    const isActiveEditionMismatch =
      current !== null && (current.versionType ?? ChecklistVersionType.Minimal) !== versionType;
    if (current !== null && !isActiveEditionMismatch) {
      return this.withCurrentViewMode(this.serializeAnswers(answers));
    }
    // Só a Mínima mantém o formato legado v1 (a API o aceita); as demais edições bloqueiam o envio.
    return versionType === ChecklistVersionType.Minimal ? JSON.stringify(answers) : null;
  }

  /** Acrescenta ao payload v3 o modo de preenchimento escolhido, quando há um com data. */
  private withCurrentViewMode(serialized: string): string {
    const preference = this.checklistState.viewModePreference();
    return preference === null
      ? serialized
      : this.answersPayload.withViewMode(serialized, preference);
  }

  /** Carrega e ativa o catálogo da edição informada (ausente ou desconhecida = Mínima) antes de qualquer parse. */
  private async ensureEditionActive(rawVersionType: unknown): Promise<void> {
    await this.catalog.ensureEditionActive(
      resolveVersionType(rawVersionType) ?? ChecklistVersionType.Minimal,
    );
  }

  /** Serializa as respostas no formato v2 e registra telemetria da quantidade omitida, sem expor conteúdo. */
  private serializeAnswers(answers: Readonly<Record<string, ItemResponseValue>>): string {
    const answerCount = Object.keys(answers).length;
    const serialized = this.answersPayload.serialize(answers);
    const sentCount = Object.keys(
      (JSON.parse(serialized) as { answers: Record<string, unknown> }).answers,
    ).length;
    if (sentCount < answerCount) {
      this.telemetry.trackEvent('checklist_answers_omitted', {
        omittedCount: answerCount - sentCount,
      });
    }
    return serialized;
  }

  /** Recarrega o registro remoto para o estado local após conflito; devolve a data usada ou `null`. */
  private async reloadRemoteChecklist(): Promise<string | null> {
    try {
      const remote = await firstValueFrom(this.cloudApi.getCurrentChecklist());
      if (remote) {
        await this.ensureEditionActive(remote.versionType);
        this.applyRemoteChecklist(remote, this.answersPayload.parse(remote.answersJson));
        return remote.updatedAt || remote.clientUpdatedAtUtc || null;
      }
      return null;
    } catch {
      this.syncErrorSignal.set(true);
      return null;
    }
  }

  /** Lê o rascunho anônimo pendente: respostas em memória têm prioridade sobre o autosave local cifrado. */
  private async readPendingAnonymousDraft(): Promise<ChecklistEncryptedAutosavePayload | null> {
    const inMemoryAnswers = this.checklistState.answers();
    if (Object.keys(inMemoryAnswers).length > 0) {
      return {
        schemaVersion: this.checklistState.state().schemaVersion,
        versionType: this.checklistState.versionType(),
        savedAt: this.checklistState.lastUpdatedAt() ?? new Date().toISOString(),
        language: this.i18n.currentLang(),
        viewMode: this.checklistState.savedViewMode() ?? undefined,
        activeCategoryIndex: this.checklistState.activeCategoryIndex(),
        activeGroupUid: this.checklistState.state().activeGroupUid ?? null,
        answers: inMemoryAnswers,
      };
    }

    return this.localAutosave.readEncryptedDraft();
  }

  /** Aplica o rascunho ao estado apenas quando ainda não há respostas em memória. */
  private async ensureDraftAppliedToState(draft: ChecklistEncryptedAutosavePayload): Promise<void> {
    if (Object.keys(this.checklistState.answers()).length > 0) {
      return;
    }
    await this.ensureEditionActive(draft.versionType);
    this.checklistState.restoreFromEncryptedAutosave({
      schemaVersion: draft.schemaVersion,
      versionType: draft.versionType,
      answers: draft.answers,
      viewMode: draft.viewMode,
      activeCategoryIndex: draft.activeCategoryIndex,
      activeGroupUid: draft.activeGroupUid ?? null,
      savedAt: draft.savedAt,
    });
  }

  /** Copia os dados de compartilhamento e conclusão do registro remoto para os sinais locais. */
  private applyShareState(remote: CloudChecklistDto): void {
    const isComplete =
      remote.isComplete === true || remote.status === 'Completed' || remote.status === 1;
    this.isServerCompletedSignal.set(isComplete);
    this.isShareEnabledSignal.set(Boolean(remote.isShareEnabled));
    this.shareTokenSignal.set(remote.shareToken ?? null);
    this.sharedAtUtcSignal.set(remote.sharedAtUtc ?? null);
    this.shareLabelSignal.set(remote.shareLabel ?? null);
    this.shareExpiresAtUtcSignal.set(remote.shareExpiresAtUtc ?? null);
    this.canEditShareMetadataSignal.set(Boolean(remote.canEditShareMetadata));
    this.shareIncludeProfileSignal.set(Boolean(remote.shareIncludeProfile));
  }

  /** Copia os dados do DTO de compartilhamento para os sinais locais. */
  private applyShareDto(share: ChecklistShareDto): void {
    this.isShareEnabledSignal.set(share.isShareEnabled);
    this.shareTokenSignal.set(share.shareToken);
    this.sharedAtUtcSignal.set(share.sharedAtUtc);
    this.shareLabelSignal.set(share.label ?? null);
    this.shareExpiresAtUtcSignal.set(share.expiresAtUtc ?? null);
    this.canEditShareMetadataSignal.set(Boolean(share.canEditShareMetadata));
    this.shareIncludeProfileSignal.set(Boolean(share.includeProfile));
  }

  /** Zera todos os sinais de compartilhamento e conclusão. */
  private clearShareState(): void {
    this.isServerCompletedSignal.set(false);
    this.isShareEnabledSignal.set(false);
    this.shareTokenSignal.set(null);
    this.sharedAtUtcSignal.set(null);
    this.shareLabelSignal.set(null);
    this.shareExpiresAtUtcSignal.set(null);
    this.canEditShareMetadataSignal.set(false);
    this.shareIncludeProfileSignal.set(false);
  }

  /** Restaura o estado a partir do registro remoto e atualiza versão e compartilhamento. */
  private applyRemoteChecklist(
    remote: CloudChecklistDto,
    parsedAnswers: Readonly<Record<string, ItemResponseValue>>,
  ): void {
    const savedTimestamp = remote.updatedAt || remote.clientUpdatedAtUtc;
    this.checklistState.restoreFromEncryptedAutosave({
      schemaVersion: remote.schemaVersion,
      versionType: remote.versionType,
      answers: parsedAnswers,
      savedAt: savedTimestamp,
    });
    this.remoteVersionSignal.set(remote.version);
    this.applyShareState(remote);
    this.syncErrorSignal.set(false);
    this.applyRemoteViewMode(remote, parsedAnswers);
    this.warnWhenVersionUnsupported();
  }

  /**
   * Adota o modo de preenchimento salvo na conta (o mais recente vence). Só com respostas: trocar o modo de um
   * checklist vazio não traz ganho. Nunca chamado com a resposta de um salvamento, para a tela não trocar no meio
   * do preenchimento.
   */
  private applyRemoteViewMode(
    remote: CloudChecklistDto,
    remoteAnswers: Readonly<Record<string, ItemResponseValue>>,
  ): void {
    const preference = this.answersPayload.readViewMode(remote.answersJson);
    if (preference !== null && Object.values(remoteAnswers).some(hasAnswerContent)) {
      this.checklistState.applyRemoteViewMode(preference);
    }
  }

  /** Avisa (no máximo uma vez por sessão) que a edição do checklist não abre neste app; o envio à nuvem fica bloqueado. */
  private warnWhenVersionUnsupported(): void {
    // Edição preenchível em descompasso com o schema (janela curta de recarga): só não envia, sem aviso.
    const isFillable = isFillableVersion(this.checklistState.versionType(), this.fillableVersions);
    if (
      !this.checklistState.isVersionSupported() &&
      !isFillable &&
      !this.hasWarnedUnsupportedVersion
    ) {
      this.hasWarnedUnsupportedVersion = true;
      this.feedbackHost.warning(this.i18n.translateUi('cloudVersionUnsupportedWarning'));
    }
  }

  /** Pergunta ao usuário se mantém a versão on-line ou a local; em falha do diálogo, assume a on-line. */
  private async promptSyncConflictChoice(): Promise<boolean> {
    try {
      return await firstValueFrom(
        this.feedbackHost
          .confirm({
            title: this.i18n.translateUi('cloudSyncConflictTitle'),
            message: this.i18n.translateUi('cloudSyncConflictMessage'),
            icon: 'fa-solid fa-cloud-arrow-up',
            confirmLabel: this.i18n.translateUi('cloudSyncConflictUseOnline'),
            cancelLabel: this.i18n.translateUi('cloudSyncConflictUseLocal'),
          })
          .pipe(take(1)),
      );
    } catch {
      return true;
    }
  }

  /** Lê a preferência persistida; só `false` explícito desabilita. */
  private readInitialEnabled(): boolean {
    const stored = this.storageRepository.get<boolean | string>(
      CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
      'local',
    );
    return stored !== false && stored !== 'false';
  }
}
