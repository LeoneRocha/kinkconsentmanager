import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable, take, timeout } from 'rxjs';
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
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import { CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY } from '../storage/storage-keys.constants';
import { StorageScopeService } from '../storage/storage-scope.service';
import {
  CHECKLIST_FILLABLE_VERSIONS,
  isEditionUpgrade,
  isFillableVersion,
  resolveVersionType,
} from '../utils/checklist-version.helper';
import { toTimestamp } from '../utils/checklist-view-mode.helper';
import { checklistFingerprint } from '../utils/checklist-fingerprint.helper';
import { AuthService } from './auth.service';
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

/** Nome base da preferência (booleana) do autosave on-line; a chave leva o sufixo do escopo de preferências. */
export { CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY };

/** Espera máxima, em milissegundos, por cada chamada à conta feita numa restauração ou antes de substituir o registro. */
export const ACCOUNT_WAIT_MS = 15_000;

/** Chave 400 da API quando o PUT tenta uma troca de edição que a conta não aceita. */
const EDITION_TRANSITION_MESSAGE_KEY = 'Validation.Checklist.VersionType.Downgrade';

/** Interrompe uma restauração iniciada em uma sessão que já terminou. */
class StaleSessionError extends Error {}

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
  /** O preenchimento deste aparelho foi enviado e aceito pela conta nesta restauração. */
  readonly uploaded?: boolean;
  /** A conta já tinha sido consultada: nada foi lido agora e o que está em memória pode ainda não estar salvo. */
  readonly fromMemory?: boolean;
  /** Quando houve envio ou comparação: o que ficou sincronizado, mesmo que o estado já tenha mudado depois. */
  readonly synced?: { readonly fingerprint: string; readonly hadAnswers: boolean };
}

/**
 * Serviço dedicado à persistência on-line do checklist na tabela `kink_consent."UserKinkCheclists"`
 * via `ChecklistCloudApiService`, gerenciando concorrência otimista (`409`), reconciliação no login e remoção remota.
 * Não grava respostas no navegador; o rascunho cifrado, inclusive o da conta com sessão expirada ou envio falho, é do
 * `ChecklistLocalAutosaveService`.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistCloudAutosaveService {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly auth = inject(AuthService);
  private readonly fillableVersions = inject(CHECKLIST_FILLABLE_VERSIONS);
  private readonly answersPayload = inject(ChecklistAnswersPayloadService);
  private readonly catalog = inject(ChecklistCatalogService);
  private readonly i18n = inject(I18nService);
  private readonly cloudApi = inject(ChecklistCloudApiService);
  private readonly localAutosave = inject(ChecklistLocalAutosaveService);
  private readonly storageRepository = inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly telemetry = inject(TelemetryService);
  private readonly scope = inject(StorageScopeService);
  private readonly maintenance = inject(ScopedStorageMaintenanceService);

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
  /** A última restauração falhou: o conteúdo da conta é desconhecido e não pode ser sobrescrito. */
  private readonly hasRestoreFailedSignal = signal<boolean>(false);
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
  /** Indica se quem abrir o link pode exportar ou imprimir; padrão `true`. */
  private readonly shareAllowPartnerExportSignal = signal<boolean>(true);

  /** Evita repetir a restauração na mesma sessão, salvo quando forçada. */
  private readonly hasAttemptedRestoreSignal = signal<boolean>(false);
  /** Sessão em que a conta já respondeu o que tem; fora dela nenhum envio de respostas sai. */
  private accountKnownSession: number | null = null;
  /** A última consulta achou respostas na conta que não chegaram ao estado. */
  private readonly hasUnappliedRemoteAnswersSignal = signal<boolean>(false);
  /** Restauração em curso, reaproveitada por chamadas concorrentes. */
  private restoreInFlight: {
    readonly session: number;
    readonly promise: Promise<ChecklistCloudRestoreResult>;
  } | null = null;
  /** Número da consulta mais recente; só ela mexe nos sinais de restauração. */
  private restoreCount = 0;
  /** Respostas de um conflito 0/4 cujo `start-new` falhou; enquanto forem as atuais, não há reenvio automático. */
  private suspendedAnswers: Readonly<Record<string, ItemResponseValue>> | null = null;

  /** Autosave on-line habilitado (somente leitura). */
  readonly isEnabled = this.enabledSignal.asReadonly();
  /** Versão remota do registro (somente leitura). */
  readonly remoteVersion = this.remoteVersionSignal.asReadonly();
  /** Indica erro de sincronização (somente leitura). */
  readonly syncError = this.syncErrorSignal.asReadonly();
  /** Indica restauração em andamento (somente leitura). */
  readonly isRestoring = this.isRestoringSignal.asReadonly();
  /** Indica que a última restauração falhou e ainda não foi refeita. */
  readonly hasRestoreFailed = this.hasRestoreFailedSignal.asReadonly();
  /**
   * A conta já foi consultada nesta sessão, sem falha e sem respostas salvas que deixaram de ser aplicadas: só então
   * um estado sem respostas permite afirmar que a conta também não tem.
   */
  readonly isAccountChecked = computed<boolean>(
    () =>
      this.hasAttemptedRestoreSignal() &&
      !this.isRestoringSignal() &&
      !this.hasUnappliedRemoteAnswersSignal(),
  );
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
  /** Indica se quem abrir o link pode exportar ou imprimir (somente leitura). */
  readonly shareAllowPartnerExport = this.shareAllowPartnerExportSignal.asReadonly();

  constructor() {
    this.scope.onPreferenceScopeChange(() => this.enabledSignal.set(this.readInitialEnabled()));
  }

  /**
   * Habilita ou desabilita o salvamento automático on-line e persiste apenas a preferência booleana do usuário.
   */
  setEnabled(enabled: boolean): void {
    this.enabledSignal.set(enabled);
    this.storageRepository.set(this.enabledKey(), enabled, undefined, 'local');
  }

  /**
   * Indica que o reenvio automático está suspenso: o `start-new` de um conflito 0/4 falhou e as respostas não mudaram
   * desde então. Reenviar sozinho só reabriria o mesmo diálogo.
   */
  isAutoUploadSuspended(): boolean {
    return (
      this.suspendedAnswers !== null &&
      this.hasSameAnswers(this.suspendedAnswers, this.checklistState.answers())
    );
  }

  /**
   * Envia o preenchimento atual para `PUT /api/v1/checklists/current` com concorrência otimista.
   */
  async save(options?: { readonly forceOverwrite?: boolean }): Promise<ChecklistCloudSaveResult> {
    const expectedVersion = options?.forceOverwrite ? null : this.remoteVersionSignal();
    const session = this.auth.sessionVersion;
    // O autosave automático não chega aqui suspenso: esta chamada é ação da pessoa ou resposta nova.
    this.suspendedAnswers = null;

    try {
      return await this.uploadPayloadToCloud(expectedVersion);
    } catch (error: unknown) {
      return await this.handleSaveFailure(error, session);
    }
  }

  /**
   * Trata a falha do envio de `save`: só o `409` entra no conflito. `session` é a sessão capturada antes do envio.
   */
  private async handleSaveFailure(
    error: unknown,
    session: number,
  ): Promise<ChecklistCloudSaveResult> {
    // Sessão encerrada com o envio em voo: nada de diálogo, recarga ou sinal para a sessão seguinte.
    if (this.isStale(session)) {
      return this.notSavedResult();
    }
    if (error instanceof HttpErrorResponse && error.status === 409) {
      return await this.resolveSaveConflict(session);
    }
    if (this.isEditionTransitionError(error)) {
      return await this.reconcileAfterEditionChange(session);
    }
    return this.failSave();
  }

  /**
   * Resolve o `409` de `save`: sem divergência de respostas, resolve em silêncio; senão pergunta qual versão manter.
   * A sessão é conferida depois de cada espera.
   */
  private async resolveSaveConflict(session: number): Promise<ChecklistCloudSaveResult> {
    const comparison = await this.resolveSameAnswersConflict();
    if (this.isStale(session)) {
      return this.notSavedResult();
    }
    if (comparison.handled !== null) {
      return comparison.handled;
    }

    const remoteEdition = comparison.remoteEdition;
    const incompatible =
      remoteEdition !== null &&
      this.editionsAreIncompatible(this.checklistState.versionType(), remoteEdition);
    const useOnline = await this.promptSyncConflictChoice(incompatible);
    if (this.isStale(session)) {
      return this.notSavedResult();
    }
    return useOnline
      ? await this.reloadAfterConflict(session)
      : await this.overwriteAfterConflict(incompatible, remoteEdition);
  }

  /** Recarrega a versão on-line escolhida no conflito. */
  private async reloadAfterConflict(session: number): Promise<ChecklistCloudSaveResult> {
    const reloadedAt = await this.reloadRemoteChecklist();
    if (this.isStale(session)) {
      return this.notSavedResult();
    }
    return { saved: false, savedAt: reloadedAt, reloadedFromCloud: true };
  }

  /**
   * Mantém a versão local: reenvia uma única vez, sem versão esperada. Em edições incompatíveis (0 e 4), cria antes um
   * registro novo na edição do aparelho; se o `start-new` falhar, o rascunho continua guardado e nada é reenviado.
   */
  private async overwriteAfterConflict(
    incompatible: boolean,
    remoteEdition: ChecklistVersionType | null,
  ): Promise<ChecklistCloudSaveResult> {
    const session = this.auth.sessionVersion;
    try {
      if (incompatible) {
        const createdVersion = await this.replaceAccountWithLocalEdition(
          this.checklistState.versionType(),
          session,
        );
        if (createdVersion === null) {
          // Sessão encerrada com o start-new em voo: nem aviso nem erro para a sessão seguinte.
          if (this.isStale(session)) {
            return this.notSavedResult();
          }
          this.reportReplaceFailure();
          return this.failSave();
        }
        const localEdition = this.checklistState.versionType();
        await this.ensureEditionActive(localEdition);
        this.applySchemaOfEdition(localEdition);
        return await this.uploadPayloadToCloud(createdVersion);
      }
      const deviceEdition = this.checklistState.versionType();
      if (remoteEdition !== null && isEditionUpgrade(deviceEdition, remoteEdition)) {
        // Conta já acima (0 ou 4 para 1): reenviar na edição do aparelho seria recusado com 400.
        await this.ensureEditionActive(remoteEdition);
        this.adoptHigherRemoteEdition(remoteEdition, deviceEdition);
      }
      return await this.uploadPayloadToCloud(null);
    } catch {
      return this.isStale(session) ? this.notSavedResult() : this.failSave();
    }
  }

  /**
   * `start-new` de um conflito 0/4 falhou: avisa na hora (o erro da barra só aparece com os detalhes abertos) e guarda
   * as respostas, para o autosave automático não reenviá-las sozinho.
   */
  private reportReplaceFailure(): void {
    this.suspendedAnswers = this.checklistState.answers();
    this.feedbackHost.warning(this.i18n.translateUi('checklistEditionReplaceFailed'));
  }

  /** Marca o erro de sincronização e devolve o resultado sem gravação. */
  private failSave(): ChecklistCloudSaveResult {
    this.syncErrorSignal.set(true);
    return this.notSavedResult();
  }

  /** Resultado de `save` quando nada foi gravado. */
  private notSavedResult(): ChecklistCloudSaveResult {
    return { saved: false, savedAt: null };
  }

  /**
   * `409` sem divergência de respostas (só a versão ou o modo mudaram em outro aparelho): adota a versão remota sem
   * diálogo, vale o modo mais recente e, só se o local for o mais novo, reenvia uma única vez com a versão nova.
   * `handled` é `null` quando as respostas diferem, a edição diverge ou o remoto não pôde ser lido, para o chamador
   * perguntar ao usuário. `remoteEdition` vem da mesma consulta, para não reler a conta.
   */
  private async resolveSameAnswersConflict(): Promise<{
    readonly handled: ChecklistCloudSaveResult | null;
    readonly remoteEdition: ChecklistVersionType | null;
  }> {
    let remote: CloudChecklistDto | null;
    let remoteAnswers: Record<string, ItemResponseValue>;
    const session = this.auth.sessionVersion;
    let remoteEdition: ChecklistVersionType | null = null;
    try {
      remote = await firstValueFrom(this.cloudApi.getCurrentChecklist());
      remoteEdition =
        remote === null
          ? null
          : (resolveVersionType(remote.versionType) ?? ChecklistVersionType.Minimal);
      const edition = this.checklistState.versionType();
      if (!remote || remoteEdition !== edition) {
        return { handled: null, remoteEdition };
      }
      await this.ensureEditionActive(remote.versionType);
      remoteAnswers = this.answersPayload.parse(remote.answersJson);
    } catch {
      return { handled: null, remoteEdition: null };
    }

    if (
      this.isStale(session) ||
      !this.hasSameAnswers(this.checklistState.answers(), remoteAnswers)
    ) {
      return { handled: null, remoteEdition };
    }

    this.remoteVersionSignal.set(remote.version);
    this.applyShareState(remote);
    this.syncErrorSignal.set(false);
    this.applyRemoteViewMode(remote, remoteAnswers);

    if (!this.isLocalViewModeNewer(remote)) {
      return {
        handled: { saved: true, savedAt: remote.updatedAt || remote.clientUpdatedAtUtc || null },
        remoteEdition,
      };
    }

    try {
      return { handled: await this.uploadPayloadToCloud(remote.version), remoteEdition };
    } catch {
      this.syncErrorSignal.set(true);
      return { handled: { saved: false, savedAt: null }, remoteEdition };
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
      this.hasAttemptedRestoreSignal.set(false);
    }

    // A restauração de outra sessão não é reaproveitada: esta faz a própria consulta.
    const session = this.auth.sessionVersion;
    if (this.restoreInFlight !== null && this.restoreInFlight.session === session) {
      return this.restoreInFlight.promise;
    }

    // Consulta feita em outra sessão não vale para esta.
    if (this.hasAttemptedRestoreSignal() && this.accountKnownSession === session) {
      const hasAnswers = Object.keys(this.checklistState.answers()).length > 0;
      return {
        restored: hasAnswers,
        savedAt: this.checklistState.lastUpdatedAt(),
        fromMemory: true,
      };
    }

    const run = { session, promise: this.executeRestore(session) };
    this.restoreInFlight = run;
    void run.promise.then(() => {
      if (this.restoreInFlight === run) {
        this.restoreInFlight = null;
      }
    });

    return run.promise;
  }

  /**
   * Exclui de forma idempotente o registro remoto em `DELETE /api/v1/checklists/current`.
   */
  async deleteRemote(timeoutMs?: number): Promise<boolean> {
    const session = this.auth.sessionVersion;
    try {
      const request: Observable<boolean> = this.cloudApi.deleteCurrentChecklist();
      await firstValueFrom(
        timeoutMs === undefined ? request : request.pipe(timeout({ first: timeoutMs })),
      );
      if (this.isStale(session)) {
        return false;
      }
      this.remoteVersionSignal.set(null);
      this.syncErrorSignal.set(false);
      this.hasUnappliedRemoteAnswersSignal.set(false);
      this.clearShareState();
      return true;
    } catch {
      return this.failUnlessStale(session);
    }
  }

  /**
   * Gera ou regenera o token de compartilhamento on-line e sincroniza os sinais locais.
   */
  async generateShareToken(
    regenerate = false,
    options?: Pick<
      GenerateChecklistShareRequest,
      'expiresPreset' | 'expiresAtUtc' | 'includeProfile' | 'allowPartnerExport'
    >,
  ): Promise<boolean> {
    const session = this.auth.sessionVersion;
    try {
      const share = await firstValueFrom(this.cloudApi.generateShareToken(regenerate, options));
      if (this.isStale(session)) {
        return false;
      }
      this.isServerCompletedSignal.set(true);
      this.applyShareDto(share);
      this.syncErrorSignal.set(false);
      return true;
    } catch {
      return this.failUnlessStale(session);
    }
  }

  /**
   * Atualiza rótulo/expiração do link ativo (plano pago).
   */
  async updateShareMetadata(payload: UpdateChecklistShareMetadataRequest): Promise<boolean> {
    const session = this.auth.sessionVersion;
    try {
      const share = await firstValueFrom(this.cloudApi.updateShareMetadata(payload));
      if (this.isStale(session)) {
        return false;
      }
      this.applyShareDto(share);
      this.syncErrorSignal.set(false);
      return true;
    } catch {
      return this.failUnlessStale(session);
    }
  }

  /**
   * Revoga o compartilhamento on-line e limpa os sinais locais de token.
   */
  async revokeShareToken(): Promise<boolean> {
    const session = this.auth.sessionVersion;
    try {
      await firstValueFrom(this.cloudApi.revokeShareToken());
      if (this.isStale(session)) {
        return false;
      }
      this.isShareEnabledSignal.set(false);
      this.shareTokenSignal.set(null);
      this.sharedAtUtcSignal.set(null);
      this.shareLabelSignal.set(null);
      this.shareExpiresAtUtcSignal.set(null);
      this.shareIncludeProfileSignal.set(false);
      this.shareAllowPartnerExportSignal.set(true);
      this.syncErrorSignal.set(false);
      return true;
    } catch {
      return this.failUnlessStale(session);
    }
  }

  /**
   * Limpa o estado de sincronização remota ao encerrar a sessão autenticada.
   */
  resetSessionState(): void {
    this.accountKnownSession = null;
    this.suspendedAnswers = null;
    this.remoteVersionSignal.set(null);
    this.syncErrorSignal.set(false);
    this.isRestoringSignal.set(false);
    this.hasAttemptedRestoreSignal.set(false);
    this.hasRestoreFailedSignal.set(false);
    this.hasUnappliedRemoteAnswersSignal.set(false);
    this.clearShareState();
  }

  /**
   * Adota a versão do registro que o "Iniciar novo" acabou de criar no servidor. A conta passa a contar como
   * consultada: uma nova restauração compararia o registro recém-criado com o que ainda está sendo enviado.
   */
  adoptStartedVersion(version: number): void {
    this.suspendedAnswers = null;
    this.accountKnownSession = this.auth.sessionVersion;
    this.remoteVersionSignal.set(version);
    this.hasAttemptedRestoreSignal.set(true);
    this.hasRestoreFailedSignal.set(false);
  }

  /**
   * Busca o registro remoto e, só depois de a conta responder, o rascunho pendente, e delega a reconciliação. Numa
   * consulta que falha o rascunho do visitante não sai do lugar.
   * Em falha, libera nova tentativa e devolve resultado vazio. Se a sessão mudar no meio, o resultado é descartado
   * sem aplicar nem enviar nada.
   */
  private async executeRestore(session: number): Promise<ChecklistCloudRestoreResult> {
    const restoreNumber = ++this.restoreCount;
    this.suspendedAnswers = null;
    // Uma falha anterior marcou o envio como recusado: a nova consulta começa sem esse erro.
    if (this.hasRestoreFailedSignal()) {
      this.syncErrorSignal.set(false);
    }
    this.hasAttemptedRestoreSignal.set(true);
    this.isRestoringSignal.set(true);
    this.hasRestoreFailedSignal.set(false);
    this.hasUnappliedRemoteAnswersSignal.set(false);

    try {
      // Antes da espera: o que mudar durante a consulta não é dado como comparado nem enviado.
      const snapshot = this.localAutosave.snapshotAnswers();
      const remote = await firstValueFrom(
        this.cloudApi.getCurrentChecklist().pipe(timeout({ first: ACCOUNT_WAIT_MS })),
      );
      this.assertSameSession(session);
      const localDraft = await this.readPendingAnonymousDraft(session, snapshot);
      this.assertSameSession(session);
      this.accountKnownSession = session;

      if (!remote) {
        const created = await this.handleMissingRemoteChecklist(localDraft, session);
        this.assertSameSession(session);
        return created;
      }

      const result = await this.reconcileRemoteChecklist(remote, localDraft, session);
      this.assertSameSession(session);
      this.markUnappliedRemoteAnswers(remote);
      return result;
    } catch {
      // Os sinais só são mexidos pela consulta mais recente; a de uma sessão encerrada não marca falha.
      if (restoreNumber === this.restoreCount) {
        this.hasAttemptedRestoreSignal.set(false);
        this.hasRestoreFailedSignal.set(!this.isStale(session));
      }
      return { restored: false, savedAt: null };
    } finally {
      if (restoreNumber === this.restoreCount) {
        this.isRestoringSignal.set(false);
      }
    }
  }

  /** Resultado de uma chamada que falhou: só marca erro se a sessão que a fez ainda é a atual. */
  private failUnlessStale(session: number): boolean {
    if (!this.isStale(session)) {
      this.syncErrorSignal.set(true);
    }
    return false;
  }

  /** Indica que a sessão em que o trabalho começou já terminou. */
  private isStale(session: number): boolean {
    return session !== this.auth.sessionVersion;
  }

  /** Aborta a restauração quando a sessão em que ela começou já terminou. */
  private assertSameSession(session: number): void {
    if (this.isStale(session)) {
      throw new StaleSessionError();
    }
  }

  /** Sem registro remoto: envia o rascunho local, quando há respostas, ou cria o primeiro checklist. */
  private async handleMissingRemoteChecklist(
    localDraft: ChecklistEncryptedAutosavePayload | null,
    session: number,
  ): Promise<ChecklistCloudRestoreResult> {
    if (localDraft && Object.keys(localDraft.answers).length > 0) {
      await this.ensureDraftAppliedToState(localDraft, session);
      const synced = this.captureSynced();
      const uploadResult = await this.uploadPayloadToCloud(null, ACCOUNT_WAIT_MS);
      if (uploadResult.saved) {
        this.clearAccountDraft();
        return { restored: true, savedAt: uploadResult.savedAt, synced };
      }
      return { restored: false, savedAt: null };
    }

    this.clearAccountDraft();
    this.remoteVersionSignal.set(null);
    this.clearShareState();
    return await this.createFirstChecklistWithPrefill(session);
  }

  /**
   * Primeiro checklist logado: o POST cria o registro e devolve respostas `prefilled` do perfil (D-14/D-16).
   * Qualquer falha segue sem pré-preenchimento e sem bloquear o usuário.
   */
  private async createFirstChecklistWithPrefill(
    session: number,
  ): Promise<ChecklistCloudRestoreResult> {
    try {
      const created = await firstValueFrom(
        this.cloudApi
          .startNewChecklist({ versionType: this.checklistState.versionType() })
          .pipe(timeout({ first: ACCOUNT_WAIT_MS })),
      );
      await this.ensureEditionActive(created.versionType);
      this.assertSameSession(session);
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
    session: number,
  ): Promise<ChecklistCloudRestoreResult> {
    const localEdition = this.resolveLocalEdition(localDraft);
    const remoteEdition = resolveVersionType(remote.versionType) ?? ChecklistVersionType.Minimal;
    const incompatible =
      localDraft !== null &&
      Object.keys(localDraft.answers).length > 0 &&
      this.editionsAreIncompatible(localEdition, remoteEdition);

    // Edição primeiro: o catálogo certo precisa estar ativo antes do parse, senão as respostas só da Completa se perdem.
    await this.ensureEditionActive(remote.versionType);
    this.assertSameSession(session);
    if (!incompatible) {
      this.adoptHigherRemoteEdition(remote.versionType, localEdition);
    }
    const remoteAnswers = this.answersPayload.parse(remote.answersJson);
    const remoteTimestamp = remote.updatedAt || remote.clientUpdatedAtUtc;

    if (!localDraft || Object.keys(localDraft.answers).length === 0) {
      return this.restoreFromRemoteOnly(remote, remoteAnswers, remoteTimestamp);
    }

    // Edições 0 e 4 nunca se misturam: o diálogo abre mesmo com as mesmas respostas.
    if (incompatible) {
      return await this.resolveConflict(
        remote,
        remoteAnswers,
        localDraft,
        remoteTimestamp,
        session,
        true,
      );
    }

    // Só conflito real de conteúdo abre o diálogo: a comparação ignora forma (v1/v2) e UIDs derivados.
    if (this.hasSameAnswers(localDraft.answers, remoteAnswers)) {
      return this.adoptRemoteVersionWhenEqual(
        remote,
        remoteAnswers,
        localDraft,
        remoteTimestamp,
        session,
      );
    }

    return await this.resolveConflict(
      remote,
      remoteAnswers,
      localDraft,
      remoteTimestamp,
      session,
      false,
    );
  }

  /**
   * Servidor já na Completa e o aparelho ainda na origem da subida (0 ou 4): o state adota a edição do servidor antes
   * de qualquer comparação ou envio, para nunca mandar um PUT que rebaixa a edição. O número 4 não é maior que 1.
   */
  private adoptHigherRemoteEdition(
    rawRemoteEdition: unknown,
    localEdition: ChecklistVersionType,
  ): void {
    const remoteEdition = resolveVersionType(rawRemoteEdition);
    if (remoteEdition !== null && isEditionUpgrade(localEdition, remoteEdition)) {
      this.checklistState.setVersionType(remoteEdition);
      this.applySchemaOfEdition(remoteEdition);
    }
  }

  /** Aplica o registro remoto quando não há rascunho local relevante e limpa o autosave local. */
  private restoreFromRemoteOnly(
    remote: CloudChecklistDto,
    remoteAnswers: Readonly<Record<string, ItemResponseValue>>,
    remoteTimestamp: string | null | undefined,
  ): ChecklistCloudRestoreResult {
    this.applyRemoteChecklist(remote, remoteAnswers);
    this.clearAccountDraft();
    return {
      restored: Object.keys(remoteAnswers).length > 0,
      savedAt: remoteTimestamp ?? null,
    };
  }

  /**
   * Adota a versão remota quando local e remoto têm o mesmo conteúdo, sem sobrescrever respostas em memória. Com o
   * estado vazio (rascunho vindo do armazenamento), aplica o conteúdo antes de apagar o rascunho; se nada puder ser
   * aplicado, o rascunho continua guardado.
   */
  private async adoptRemoteVersionWhenEqual(
    remote: CloudChecklistDto,
    remoteAnswers: Readonly<Record<string, ItemResponseValue>>,
    localDraft: ChecklistEncryptedAutosavePayload,
    remoteTimestamp: string | null | undefined,
    session: number,
  ): Promise<ChecklistCloudRestoreResult> {
    this.remoteVersionSignal.set(remote.version);
    this.syncErrorSignal.set(false);
    this.applyShareState(remote);
    let synced: ChecklistCloudRestoreResult['synced'];
    if (this.hasAnswersInState()) {
      this.applyRemoteViewMode(remote, remoteAnswers);
      // A comparação foi com o rascunho lido antes da consulta: é ele que está sincronizado.
      synced = this.captureSynced(localDraft.answers);
    } else {
      await this.applyEqualContent(remote, remoteAnswers, localDraft, session);
    }
    const restored = this.hasAnswersInState();
    if (restored) {
      this.clearAccountDraft();
    }
    return { restored, savedAt: remoteTimestamp ?? null, synced };
  }

  /**
   * Aplica o registro remoto ao estado vazio; o rascunho só prevalece quando é uma migração pendente para a Completa
   * (conta em 0 ou 4), para não rebaixar. O número da edição não indica ordem.
   */
  private async applyEqualContent(
    remote: CloudChecklistDto,
    remoteAnswers: Readonly<Record<string, ItemResponseValue>>,
    localDraft: ChecklistEncryptedAutosavePayload,
    session: number,
  ): Promise<void> {
    const draftEdition = resolveVersionType(localDraft.versionType) ?? ChecklistVersionType.Minimal;
    const remoteEdition = resolveVersionType(remote.versionType) ?? ChecklistVersionType.Minimal;
    if (isEditionUpgrade(remoteEdition, draftEdition)) {
      await this.ensureDraftAppliedToState(localDraft, session);
      this.applyRemoteViewMode(remote, remoteAnswers);
      return;
    }
    this.applyRemoteChecklist(remote, remoteAnswers);
  }

  /** Indica se há ao menos uma resposta em memória. */
  private hasAnswersInState(): boolean {
    return Object.keys(this.checklistState.answers()).length > 0;
  }

  /** Pergunta qual versão manter: aplica a remota ou envia a local com a versão remota esperada. */
  private async resolveConflict(
    remote: CloudChecklistDto,
    remoteAnswers: Readonly<Record<string, ItemResponseValue>>,
    localDraft: ChecklistEncryptedAutosavePayload,
    remoteTimestamp: string | null | undefined,
    session: number,
    incompatible: boolean,
  ): Promise<ChecklistCloudRestoreResult> {
    const useOnline = await this.promptSyncConflictChoice(incompatible);
    this.assertSameSession(session);
    let finalSavedAt: string | null = remoteTimestamp ?? null;
    let synced: ChecklistCloudRestoreResult['synced'];
    let uploaded = false;
    const remoteEdition = resolveVersionType(remote.versionType) ?? ChecklistVersionType.Minimal;

    if (useOnline) {
      await this.ensureEditionActive(remote.versionType);
      this.assertSameSession(session);
      this.applyRemoteChecklist(remote, remoteAnswers);
    } else {
      await this.ensureDraftAppliedToState(localDraft, session);
      // O rascunho devolve o estado à edição dele: com a conta já acima (0 ou 4 para 1), o PUT rebaixaria.
      const localEdition = this.resolveLocalEdition(localDraft);
      if (isEditionUpgrade(localEdition, remoteEdition)) {
        await this.ensureEditionActive(remote.versionType);
        this.assertSameSession(session);
        this.adoptHigherRemoteEdition(remote.versionType, localEdition);
      }
      // Antes do envio, para o PUT já levar o modo mais recente.
      this.applyRemoteViewMode(remote, remoteAnswers);
      synced = this.captureSynced();
      let expectedVersion = remote.version;
      if (incompatible) {
        const createdVersion = await this.replaceAccountWithLocalEdition(
          resolveVersionType(localDraft.versionType) ?? ChecklistVersionType.Minimal,
          session,
        );
        if (createdVersion === null) {
          // start-new falhou: o rascunho continua guardado, nada é enviado e o erro fica sinalizado para o mesmo
          // diálogo não ser tratado como salvamento. A edição do aparelho volta a valer no catálogo.
          this.assertSameSession(session);
          this.syncErrorSignal.set(true);
          const keptEdition = this.resolveLocalEdition(localDraft);
          await this.ensureEditionActive(keptEdition);
          this.assertSameSession(session);
          this.applySchemaOfEdition(keptEdition);
          this.reportReplaceFailure();
          return {
            restored: Object.keys(this.checklistState.answers()).length > 0,
            savedAt: null,
            fromMemory: true,
          };
        }
        expectedVersion = createdVersion;
        const draftEdition =
          resolveVersionType(localDraft.versionType) ?? ChecklistVersionType.Minimal;
        await this.ensureEditionActive(draftEdition);
        this.assertSameSession(session);
        this.applySchemaOfEdition(draftEdition);
      }
      const uploadResult = await this.uploadPayloadToCloud(expectedVersion, ACCOUNT_WAIT_MS);
      if (!uploadResult.saved) {
        // Envio bloqueado ou falho: o rascunho local não subiu, continua guardado e nada é dado como salvo.
        return {
          restored: Object.keys(this.checklistState.answers()).length > 0,
          savedAt: null,
          fromMemory: true,
        };
      }
      finalSavedAt = uploadResult.savedAt;
      uploaded = true;
    }

    this.clearAccountDraft();
    return {
      restored: Object.keys(this.checklistState.answers()).length > 0,
      savedAt: finalSavedAt,
      synced,
      uploaded,
    };
  }

  /** Impressão digital do que vai ser enviado (ou foi comparado), antes de qualquer espera. */
  private captureSynced(
    answers: Readonly<Record<string, ItemResponseValue>> = this.checklistState.answers(),
  ): { readonly fingerprint: string; readonly hadAnswers: boolean } {
    return {
      fingerprint: checklistFingerprint({
        answers,
        viewMode: this.checklistState.viewMode(),
        activeCategoryIndex: this.checklistState.activeCategoryIndex(),
        activeGroupUid: this.checklistState.state().activeGroupUid ?? null,
        language: this.i18n.currentLang(),
      }),
      hadAnswers: Object.keys(answers).length > 0,
    };
  }

  /** Envia o snapshot atual ao servidor e atualiza versão remota e estado de compartilhamento com a resposta. */
  private async uploadPayloadToCloud(
    expectedVersion: number | null,
    timeoutMs?: number,
  ): Promise<ChecklistCloudSaveResult> {
    const result = await this.putCurrentChecklist(expectedVersion, timeoutMs);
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
    timeoutMs?: number,
  ): Promise<{ readonly dto: CloudChecklistDto; readonly savedAt: string } | null> {
    if (!this.checklistState.isVersionSupported()) {
      // Edição sem catálogo neste app: não envia o PUT (geraria 400 Downgrade) e não marca erro de sincronização.
      this.warnWhenVersionUnsupported();
      return null;
    }
    // Sem saber o que a conta tem, um PUT sem versão esperada substituiria o registro.
    if (this.hasRestoreFailedSignal()) {
      this.syncErrorSignal.set(true);
      return null;
    }
    const session = this.auth.sessionVersion;
    // Conta nunca consultada nesta sessão também é desconhecida (ex.: sessão que chegou depois da tela abrir).
    if (this.accountKnownSession !== session) {
      return null;
    }
    const draft = this.checklistState.exportDraftSnapshot(this.i18n.currentLang());
    const answersJson = await this.buildAnswersJson(draft.answers);
    if (answersJson === null) {
      // Fora da Mínima, sem o catálogo da edição ativo: não envia (o v1 legado apagaria respostas em silêncio).
      this.syncErrorSignal.set(true);
      return null;
    }
    if (this.isStale(session)) {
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

    const upload = this.cloudApi.upsertCurrentChecklist(request);
    const savedDto = await firstValueFrom(
      timeoutMs === undefined ? upload : upload.pipe(timeout({ first: timeoutMs })),
    );
    if (this.isStale(session)) {
      return null;
    }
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
    const session = this.auth.sessionVersion;
    this.suspendedAnswers = null;
    try {
      const remote = await firstValueFrom(this.cloudApi.getCurrentChecklist());
      if (remote) {
        await this.ensureEditionActive(remote.versionType);
        this.assertSameSession(session);
        this.applyRemoteChecklist(remote, this.answersPayload.parse(remote.answersJson));
        this.markUnappliedRemoteAnswers(remote);
        return remote.updatedAt || remote.clientUpdatedAtUtc || null;
      }
      return null;
    } catch {
      if (!this.isStale(session)) {
        this.syncErrorSignal.set(true);
      }
      return null;
    }
  }

  /** Marca quando a conta tem respostas da pessoa e nenhuma chegou ao estado. */
  private markUnappliedRemoteAnswers(remote: CloudChecklistDto): void {
    this.hasUnappliedRemoteAnswersSignal.set(
      !this.checklistState.hasUserContent() &&
        this.answersPayload.hasStoredUserAnswers(remote.answersJson),
    );
  }

  /** Rascunho local que ainda falta reconciliar com a conta (ver `takePendingDraft`). */
  private readPendingAnonymousDraft(
    session: number,
    snapshot: ChecklistEncryptedAutosavePayload | null,
  ): Promise<ChecklistEncryptedAutosavePayload | null> {
    return this.localAutosave.takePendingDraft(() => !this.isStale(session), snapshot);
  }

  /** A reconciliação só apaga o rascunho lido da conta; o do visitante, quando preservado, fica. */
  private clearAccountDraft(): void {
    this.localAutosave.clearReconciledDraft(this.checklistState.ownerAccountId);
  }

  /** Aplica o rascunho ao estado apenas quando ainda não há respostas em memória. */
  private async ensureDraftAppliedToState(
    draft: ChecklistEncryptedAutosavePayload,
    session: number,
  ): Promise<void> {
    if (Object.keys(this.checklistState.answers()).length > 0) {
      return;
    }
    await this.ensureEditionActive(draft.versionType);
    this.assertSameSession(session);
    this.checklistState.restoreFromEncryptedAutosave({
      schemaVersion: draft.schemaVersion,
      versionType: draft.versionType,
      answers: draft.answers,
      viewMode: draft.viewMode,
      activeCategoryIndex: draft.activeCategoryIndex,
      activeGroupUid: draft.activeGroupUid ?? null,
      savedAt: draft.savedAt,
    });
    this.applySchemaOfEdition(
      resolveVersionType(draft.versionType) ?? ChecklistVersionType.Minimal,
    );
  }

  /** Entrega o schema ao estado quando o catálogo ativo é o da edição pedida. */
  private applySchemaOfEdition(edition: ChecklistVersionType): void {
    const schema = this.catalog.current();
    if (schema !== null && (schema.versionType ?? ChecklistVersionType.Minimal) === edition) {
      this.checklistState.initializeSchema(schema);
    }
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
    this.shareAllowPartnerExportSignal.set(remote.shareAllowPartnerExport ?? true);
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
    this.shareAllowPartnerExportSignal.set(share.allowPartnerExport ?? true);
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
    this.shareAllowPartnerExportSignal.set(true);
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
  private async promptSyncConflictChoice(incompatible = false): Promise<boolean> {
    const baseMessage = this.i18n.translateUi('cloudSyncConflictMessage');
    const message = incompatible
      ? `${baseMessage} ${this.i18n.translateUi('checklistEditionConflictReplaceHint')}`
      : baseMessage;
    try {
      return await firstValueFrom(
        this.feedbackHost
          .confirm({
            title: this.i18n.translateUi('cloudSyncConflictTitle'),
            message,
            icon: 'fa-solid fa-cloud-arrow-up',
            confirmLabel: this.i18n.translateUi('cloudSyncConflictUseOnline'),
            cancelLabel: this.i18n.translateUi('cloudSyncConflictUseLocal'),
            // Entre 0 e 4 "manter deste aparelho" substitui a conta: fechar sem escolher não pode valer.
            disableClose: incompatible,
          })
          .pipe(take(1)),
      );
    } catch {
      return true;
    }
  }

  /** Só 0 e 4 são incompatíveis entre si. O 0 é valor válido; outras edições seguem o conflito de conteúdo. */
  private editionsAreIncompatible(
    local: ChecklistVersionType,
    remote: ChecklistVersionType,
  ): boolean {
    return (
      (local === ChecklistVersionType.Minimal && remote === ChecklistVersionType.Simplified) ||
      (local === ChecklistVersionType.Simplified && remote === ChecklistVersionType.Minimal)
    );
  }

  /** Edição do rascunho quando o estado ainda está vazio; senão, a edição em memória. */
  private resolveLocalEdition(
    localDraft: ChecklistEncryptedAutosavePayload | null,
  ): ChecklistVersionType {
    if (this.hasAnswersInState()) {
      return this.checklistState.versionType();
    }
    if (localDraft !== null) {
      return resolveVersionType(localDraft.versionType) ?? ChecklistVersionType.Minimal;
    }
    return this.checklistState.versionType();
  }

  /**
   * Cria um registro novo na edição do aparelho, substituindo o da conta. Devolve a versão criada ou `null` em falha.
   * Não aplica o pré-preenchimento: as respostas locais serão enviadas em seguida.
   */
  private async replaceAccountWithLocalEdition(
    edition: ChecklistVersionType,
    session: number,
  ): Promise<number | null> {
    try {
      const created = await firstValueFrom(
        this.cloudApi
          .startNewChecklist({ versionType: edition })
          .pipe(timeout({ first: ACCOUNT_WAIT_MS })),
      );
      this.assertSameSession(session);
      this.adoptStartedVersion(created.version);
      return created.version;
    } catch {
      return null;
    }
  }

  /** Indica 400 de troca de edição recusada pela conta. */
  private isEditionTransitionError(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse) || error.status !== 400) {
      return false;
    }
    const body: unknown = error.error;
    return (
      body !== null &&
      typeof body === 'object' &&
      'messageKey' in body &&
      (body as { readonly messageKey?: unknown }).messageKey === EDITION_TRANSITION_MESSAGE_KEY
    );
  }

  /**
   * Relê a conta depois de um 400 de troca de edição e segue a mesma tabela de reconciliação, sem repetir o PUT que
   * falhou. A escolha da pessoa no diálogo ainda pode criar um registro novo e enviar.
   */
  private async reconcileAfterEditionChange(session: number): Promise<ChecklistCloudSaveResult> {
    try {
      const remote = await firstValueFrom(
        this.cloudApi.getCurrentChecklist().pipe(timeout({ first: ACCOUNT_WAIT_MS })),
      );
      this.assertSameSession(session);
      if (remote === null) {
        return this.failSave();
      }
      const snapshot = this.checklistState.exportDraftSnapshot(this.i18n.currentLang());
      const localDraft: ChecklistEncryptedAutosavePayload = {
        schemaVersion: snapshot.schemaVersion,
        versionType: snapshot.versionType,
        savedAt: snapshot.exportedAt,
        language: snapshot.language,
        activeCategoryIndex: this.checklistState.activeCategoryIndex(),
        activeGroupUid: this.checklistState.state().activeGroupUid ?? null,
        answers: snapshot.answers,
      };
      const reconciled = await this.reconcileRemoteChecklist(remote, localDraft, session);
      this.assertSameSession(session);
      if (reconciled.uploaded) {
        return { saved: true, savedAt: reconciled.savedAt };
      }
      const remoteEdition = resolveVersionType(remote.versionType) ?? ChecklistVersionType.Minimal;
      const appliedRemote =
        this.checklistState.versionType() === remoteEdition &&
        this.hasSameAnswers(
          this.checklistState.answers(),
          this.answersPayload.parse(remote.answersJson),
        );
      if (appliedRemote) {
        return {
          saved: false,
          savedAt: remote.updatedAt || remote.clientUpdatedAtUtc || null,
          reloadedFromCloud: true,
        };
      }
      return this.notSavedResult();
    } catch {
      if (this.isStale(session)) {
        return this.notSavedResult();
      }
      return this.failSave();
    }
  }

  /** Chave da preferência no escopo ativo, depois de mover a chave sem sufixo para o visitante. */
  private enabledKey(): string {
    this.maintenance.migrateLegacyKey(CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY, null);
    return resolveScopedStorageKey(
      CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
      this.scope.preferenceUserId(),
    );
  }

  /** Lê a preferência persistida; só `false` explícito desabilita. */
  private readInitialEnabled(): boolean {
    const stored = this.storageRepository.get<boolean | string>(this.enabledKey(), 'local');
    return stored !== false && stored !== 'false';
  }
}
