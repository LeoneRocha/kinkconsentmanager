import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  InjectionToken,
  signal,
  untracked,
} from '@angular/core';
import {
  AutosavePersistenceMode,
  GenerateChecklistShareRequest,
  UpdateChecklistShareMetadataRequest,
} from '../models';
import { AuthService } from './auth.service';
import {
  ChecklistCloudAutosaveService,
  ChecklistCloudRestoreResult,
} from './checklist-cloud-autosave.service';
import {
  ChecklistEncryptedAutosavePayload,
  ChecklistLocalAutosaveService,
} from './checklist-local-autosave.service';
import { ChecklistStateService } from './checklist-state.service';
import { checklistFingerprint } from '../utils/checklist-fingerprint.helper';
import { CryptoService } from './crypto.service';
import { I18nService } from './i18n.service';
import { StorageService } from './storage.service';

export {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_ENCRYPTED_AUTOSAVE_KEY,
} from './checklist-local-autosave.service';
export { CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY } from './checklist-cloud-autosave.service';
export type { ChecklistEncryptedAutosavePayload };

/** Intervalo padrão, em milissegundos, do salvamento periódico. */
export const DEFAULT_AUTOSAVE_INTERVAL_MS = 60_000;
/** Espera padrão, em milissegundos, do debounce do salvamento on-line após uma alteração. */
export const DEFAULT_ONLINE_DEBOUNCE_MS = 2_500;

/** Espera máxima, em milissegundos, do "Limpar tudo" pelo envio em voo e pela exclusão na conta. */
export const CLEAR_WAIT_MS = 15_000;

/** Token do intervalo do salvamento periódico; pode ser sobrescrito em testes. */
export const CHECKLIST_AUTOSAVE_INTERVAL_MS = new InjectionToken<number>(
  'CHECKLIST_AUTOSAVE_INTERVAL_MS',
  {
    providedIn: 'root',
    factory: () => DEFAULT_AUTOSAVE_INTERVAL_MS,
  },
);

/** Token do debounce do salvamento on-line; pode ser sobrescrito em testes. */
export const CHECKLIST_ONLINE_DEBOUNCE_MS = new InjectionToken<number>(
  'CHECKLIST_ONLINE_DEBOUNCE_MS',
  {
    providedIn: 'root',
    factory: () => DEFAULT_ONLINE_DEBOUNCE_MS,
  },
);

/**
 * Orquestrador único do salvamento automático do checklist.
 * Coordena timers (`setInterval`, `pagehide` e debounce reativo de 2,5s no modo on-line),
 * controle de alterações pendentes (`hasUnsavedChanges`) e roteamento transparente entre
 * `ChecklistLocalAutosaveService` (visitante offline) e `ChecklistCloudAutosaveService` (usuário autenticado).
 */
@Injectable({ providedIn: 'root' })
export class ChecklistAutosaveService {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly localAutosave = inject(ChecklistLocalAutosaveService);
  private readonly cloudAutosave = inject(ChecklistCloudAutosaveService);
  private readonly crypto = inject(CryptoService);
  private readonly storage = inject(StorageService);
  private readonly intervalMs = inject(CHECKLIST_AUTOSAVE_INTERVAL_MS);
  private readonly onlineDebounceMs = inject(CHECKLIST_ONLINE_DEBOUNCE_MS);

  /** Data ISO do último salvamento ou restauração bem-sucedidos. */
  private readonly lastAutosavedAtSignal = signal<string | null>(null);
  /** Indica salvamento em andamento, evitando execuções concorrentes. */
  private readonly isSavingSignal = signal<boolean>(false);
  /** Indica que os timers de autosave estão ativos. */
  private readonly isRunningSignal = signal<boolean>(false);
  /** Impressão digital do estado na última gravação, usada para detectar alterações pendentes. */
  private readonly lastSavedFingerprintSignal = signal<string>(this.computeStateFingerprint());

  /**
   * O último estado salvo ou restaurado tinha respostas. Só assim um estado vazio representa uma remoção feita pela
   * pessoa e precisa subir; sem isso, o vazio é apenas um checklist ainda sem respostas e nada é enviado.
   */
  private lastSavedHadAnswers = false;

  /** Vezes em que o conteúdo local foi trocado pelo da conta num conflito de salvamento. */
  private readonly accountReloadCountSignal = signal<number>(0);

  /** Identificador do timer periódico. */
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  /** Identificador do timer de debounce do modo on-line. */
  private debounceHandle: ReturnType<typeof setTimeout> | null = null;
  /** Execução exclusiva em andamento (salvamento ou subida de edição); `null` quando livre. */
  private activeRun: Promise<unknown> | null = null;
  /** O preenchimento foi restaurado sem sessão: se ela chegar depois, a conta precisa ser consultada. */
  private isOpenAsGuest = false;
  /** Listener de `pagehide` que grava alterações pendentes ao sair da página. */
  private pageHideListener: (() => void) | null = null;

  /** Destino do salvamento: `online` com sessão autenticada, `local` caso contrário. */
  readonly persistenceMode = computed<AutosavePersistenceMode>(() =>
    this.auth.isAuthenticated() ? 'online' : 'local',
  );
  /** Indica se o modo ativo é on-line. */
  readonly isOnlineMode = computed<boolean>(() => this.persistenceMode() === 'online');
  /** Indica se o autosave está habilitado no modo ativo. */
  readonly isEnabled = computed<boolean>(() =>
    this.isOnlineMode() ? this.cloudAutosave.isEnabled() : this.localAutosave.isEnabled(),
  );
  /** Data ISO do último autosave (somente leitura). */
  readonly lastAutosavedAt = this.lastAutosavedAtSignal.asReadonly();
  /** Indica salvamento em andamento (somente leitura). */
  readonly isSaving = this.isSavingSignal.asReadonly();
  /** Vezes em que um conflito de salvamento manteve o conteúdo da conta (somente leitura). */
  readonly accountReloadCount = this.accountReloadCountSignal.asReadonly();
  /** Indica se o rascunho local é gravado cifrado. */
  readonly isEncrypted = this.localAutosave.isEncrypted;
  /** Indica timers ativos (somente leitura). */
  readonly isRunning = this.isRunningSignal.asReadonly();
  /** Versão remota do checklist, delegada ao serviço de nuvem. */
  readonly remoteVersion = this.cloudAutosave.remoteVersion;
  /** Indica erro de sincronização, delegado ao serviço de nuvem. */
  readonly syncError = this.cloudAutosave.syncError;
  /** Indica restauração remota em andamento. */
  readonly isRestoringRemote = this.cloudAutosave.isRestoring;
  /** Indica que a consulta da conta falhou: o preenchimento fica pausado para não sobrescrevê-la. */
  readonly hasAccountLoadFailed = this.cloudAutosave.hasRestoreFailed;
  /** Indica que a conta já foi consultada nesta sessão, sem falha. */
  readonly isAccountChecked = this.cloudAutosave.isAccountChecked;
  /** Indica checklist concluído no servidor. */
  readonly isServerCompleted = this.cloudAutosave.isServerCompleted;
  /** Indica compartilhamento ativo. */
  readonly isShareEnabled = this.cloudAutosave.isShareEnabled;
  /** Token do link de compartilhamento ativo. */
  readonly shareToken = this.cloudAutosave.shareToken;
  /** Data UTC do compartilhamento. */
  readonly sharedAtUtc = this.cloudAutosave.sharedAtUtc;
  /** Rótulo do link de compartilhamento. */
  readonly shareLabel = this.cloudAutosave.shareLabel;
  /** Expiração do link de compartilhamento. */
  readonly shareExpiresAtUtc = this.cloudAutosave.shareExpiresAtUtc;
  /** Indica se rótulo e expiração do link podem ser editados. */
  readonly canEditShareMetadata = this.cloudAutosave.canEditShareMetadata;
  /** Indica se o link inclui o perfil. */
  readonly shareIncludeProfile = this.cloudAutosave.shareIncludeProfile;
  /** Indica se quem abrir o link pode exportar ou imprimir. */
  readonly shareAllowPartnerExport = this.cloudAutosave.shareAllowPartnerExport;
  /** Indica alterações ainda não gravadas, comparando as impressões digitais do estado atual e do último salvo. */
  readonly hasUnsavedChanges = computed<boolean>(
    () => this.computeStateFingerprint() !== this.lastSavedFingerprintSignal(),
  );
  /** Indica se o link pode ser gerado: modo on-line, checklist concluído no servidor, sem pendências e sem salvamento em curso. */
  readonly canShareOnline = computed<boolean>(
    () =>
      this.isOnlineMode() &&
      this.isServerCompleted() &&
      !this.hasUnsavedChanges() &&
      !this.isSaving(),
  );

  /** Agenda o salvamento on-line com debounce sempre que o estado muda e o autosave está ativo. */
  constructor() {
    this.auth.onSessionUser((userId) => this.claimChecklistData(userId));
    this.auth.onSessionRestored(() => this.syncLateSession());
    effect(() => {
      const running = this.isRunningSignal();
      const online = this.isOnlineMode();
      const enabled = this.isEnabled();
      const restoring = this.isRestoringRemote();
      const currentFingerprint = this.computeStateFingerprint();
      const savedFingerprint = this.lastSavedFingerprintSignal();

      untracked(() => {
        this.clearDebounceTimer();
        if (running && online && enabled && !restoring && currentFingerprint !== savedFingerprint) {
          this.debounceHandle = setTimeout(() => {
            this.debounceHandle = null;
            void this.saveIfDirty();
          }, this.onlineDebounceMs);
        }
      });
    });
  }

  /**
   * Inicializa o modo ativo (local ou on-line), restaura progresso salvo, inicia timers quando habilitado
   * e registra limpeza automática na destruição do componente hospedeiro.
   */
  start(destroyRef?: DestroyRef): void {
    if (!this.isOnlineMode()) {
      this.localAutosave.initializeSessionKey();
    }
    void this.restoreFromAutosave();

    if (this.isEnabled()) {
      this.startTimers();
    }

    destroyRef?.onDestroy(() => {
      this.stop();
    });
  }

  /**
   * Habilita ou desabilita o salvamento automático para o modo ativo (`local` ou `online`).
   */
  setEnabled(enabled: boolean): void {
    if (this.isOnlineMode()) {
      this.cloudAutosave.setEnabled(enabled);
    } else {
      this.localAutosave.setEnabled(enabled);
    }

    if (enabled) {
      this.startTimers();
    } else {
      this.stop();
    }
  }

  /**
   * Para todos os timers ativos (periódico, debounce) e remove listeners de ciclo de vida.
   */
  stop(): void {
    this.clearDebounceTimer();
    if (this.intervalHandle !== null) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    if (typeof window !== 'undefined' && this.pageHideListener !== null) {
      window.removeEventListener('pagehide', this.pageHideListener);
      this.pageHideListener = null;
    }
    this.isRunningSignal.set(false);
  }

  /**
   * Constrói o snapshot completo das respostas atuais (delegando para o serviço local).
   */
  buildPayload(): ChecklistEncryptedAutosavePayload {
    return this.localAutosave.buildPayload();
  }

  /**
   * Persiste alterações pendentes apenas quando o switch automático está ativo e houve mudanças.
   */
  async saveIfDirty(): Promise<boolean> {
    // Sem saber o que a conta tem (consulta em curso ou com falha), o envio automático poderia sobrescrevê-la.
    const isAccountUnknown = this.isRestoringRemote() || this.hasAccountLoadFailed();
    if (!this.isEnabled() || (this.isOnlineMode() && isAccountUnknown)) {
      return false;
    }

    const currentFingerprint = this.computeStateFingerprint();
    if (currentFingerprint === this.lastSavedFingerprintSignal()) {
      return false;
    }

    if (!this.hasAnswers()) {
      if (!this.isOnlineMode()) {
        this.localAutosave.clear();
      } else if (this.lastSavedHadAnswers && this.cloudAutosave.remoteVersion() !== null) {
        // Vazio se sincroniza com PUT (com a versão esperada), nunca com DELETE: excluir é sempre ação explícita.
        return this.saveNow();
      }

      this.lastAutosavedAtSignal.set(null);
      this.markSaved(currentFingerprint, false);
      return false;
    }

    return this.saveNow();
  }

  /**
   * Executa o salvamento imediato no destino correspondente ao modo de sessão ativo.
   */
  async saveNow(options?: { readonly forceOverwrite?: boolean }): Promise<boolean> {
    // Com a consulta em curso ainda não se sabe o que a conta tem.
    if (this.isSavingSignal() || (this.isOnlineMode() && this.isRestoringRemote())) {
      return false;
    }
    return this.runExclusive(() => this.persistCurrent(options));
  }

  /**
   * Executa `task` com exclusão mútua em relação aos salvamentos: aguarda o salvamento em voo terminar, cancela o debounce
   * pendente e mantém `isSaving` ligado até o fim, de modo que nenhum autosave concorrente faça PUT com a mesma
   * `expectedVersion`. A tarefa recebe `persist`, o salvamento sem trava, para não competir consigo mesma.
   */
  async runExclusive<T>(task: (persist: () => Promise<boolean>) => Promise<T>): Promise<T> {
    while (this.activeRun !== null) {
      await this.activeRun.catch(() => undefined);
    }
    this.clearDebounceTimer();
    this.isSavingSignal.set(true);
    try {
      const run = task(() => this.persistCurrent());
      this.activeRun = run;
      return await run;
    } finally {
      this.activeRun = null;
      this.isSavingSignal.set(false);
    }
  }

  /** Salva no destino do modo de sessão ativo e atualiza os marcadores de "salvo"; o chamador já detém a trava. */
  private async persistCurrent(options?: { readonly forceOverwrite?: boolean }): Promise<boolean> {
    const fingerprint = this.computeStateFingerprint();
    const hadAnswers = this.hasAnswers();

    if (this.isOnlineMode()) {
      const result = await this.cloudAutosave.save(options);
      if (result.saved) {
        this.lastAutosavedAtSignal.set(result.savedAt);
        this.markSaved(fingerprint, hadAnswers);
        return true;
      }
      if (result.reloadedFromCloud) {
        this.lastAutosavedAtSignal.set(result.savedAt);
        this.markCurrentAsSaved();
        this.accountReloadCountSignal.update((count) => count + 1);
      }
      return false;
    }

    const localResult = await this.localAutosave.save();
    if (localResult.saved) {
      this.lastAutosavedAtSignal.set(localResult.savedAt);
      this.markSaved(fingerprint, hadAnswers);
    }
    return localResult.saved;
  }

  /**
   * Restaura o preenchimento salvo a partir da nuvem (autenticado) ou do `localStorage` cifrado (visitante).
   */
  async restoreFromAutosave(): Promise<boolean> {
    if (this.isOnlineMode()) {
      const result = await this.cloudAutosave.restore();
      this.markRestored(result);
      return result.restored;
    }

    this.isOpenAsGuest = true;
    const localResult = await this.localAutosave.restore();
    // A sessão pode ter chegado durante a leitura: aí quem decide o que está salvo é a consulta à conta.
    if (localResult.restored && !this.isOnlineMode()) {
      this.lastAutosavedAtSignal.set(localResult.savedAt);
      this.markCurrentAsSaved();
    }
    return localResult.restored;
  }

  /** A sessão chegou depois de o preenchimento abrir como visitante: consulta a conta e reconcilia. */
  private syncLateSession(): void {
    if (this.isOpenAsGuest) {
      this.isOpenAsGuest = false;
      void this.syncOnSessionStarted();
    }
  }

  /**
   * Dispara a sincronização/reconciliação com a nuvem imediatamente após o login.
   */
  async syncOnSessionStarted(): Promise<boolean> {
    const result = await this.cloudAutosave.restore({ force: true });
    this.markRestored(result);
    return result.restored;
  }

  /**
   * Marca o que a restauração deixou sincronizado. Sem consulta nova, nada é marcado, para não esconder um envio em voo
   * ou que falhou; quando houve envio ou comparação, vale só a impressão digital do que foi enviado, e uma alteração
   * feita no meio continua pendente.
   */
  private markRestored(result: ChecklistCloudRestoreResult): void {
    if (!result.restored || result.fromMemory) {
      return;
    }
    this.lastAutosavedAtSignal.set(result.savedAt);
    if (result.synced) {
      this.markSaved(result.synced.fingerprint, result.synced.hadAnswers);
    } else {
      this.markCurrentAsSaved();
    }
  }

  /**
   * Limpa respostas em memória, rascunhos locais, chave em IndexedDB, `sessionStorage`
   * e estado de sincronização ao encerrar a sessão autenticada ou excluir a conta.
   */
  handleLogoutCleanup(): void {
    this.stop();
    this.isOpenAsGuest = false;
    this.checklistState.resetAllAnswers();
    this.checklistState.clearStartModeConfirmation();
    this.checklistState.ownerAccountId = null;
    this.localAutosave.clear();
    this.cloudAutosave.resetSessionState();
    this.localAutosave.resetRestoreAttempt();
    void this.crypto.resetSessionKey();
    this.storage.clearSession();
    this.lastAutosavedAtSignal.set(null);
    this.markCurrentAsSaved();
  }

  /**
   * A conta informada vai assumir a sessão. Respostas e rascunho de outra conta são descartados antes de qualquer tela,
   * comparação ou envio; os de visitante passam a ser dela, e os dela própria ficam como estão.
   */
  private claimChecklistData(userId: number): void {
    const owner = this.checklistState.ownerAccountId;
    if (owner !== null && owner !== userId) {
      this.checklistState.resetAllAnswers();
      this.checklistState.clearStartModeConfirmation();
      this.localAutosave.clear();
      this.localAutosave.resetRestoreAttempt();
      this.cloudAutosave.resetSessionState();
      this.lastAutosavedAtSignal.set(null);
      this.markCurrentAsSaved();
    }
    this.checklistState.ownerAccountId = userId;
  }

  /**
   * "Limpar tudo": espera o envio em voo (ou a restauração), exclui o registro da conta e só então apaga as respostas em
   * memória e o rascunho local, tudo sob a mesma trava, para nada recriar o que foi excluído.
   * @returns `false` quando não foi possível garantir a exclusão; nesse caso as respostas continuam em memória.
   */
  async clearAutosave(): Promise<boolean> {
    const session = this.auth.sessionVersion;
    this.clearDebounceTimer();
    if (this.isBusy() && !(await this.waitForIdle(session))) {
      return false;
    }

    return this.runExclusive(async () => {
      // A sessão mudou enquanto esperava a vez: o registro agora pode ser de outra conta.
      if (session !== this.auth.sessionVersion) {
        return false;
      }
      if (this.isOnlineMode()) {
        if (!(await this.cloudAutosave.deleteRemote(CLEAR_WAIT_MS))) {
          return false;
        }
      } else {
        this.cloudAutosave.resetSessionState();
        this.checklistState.ownerAccountId = null;
      }
      this.checklistState.resetAllAnswers();
      this.localAutosave.clear();
      this.lastAutosavedAtSignal.set(null);
      this.markCurrentAsSaved();
      return true;
    });
  }

  /** Há salvamento sob a trava ou restauração da conta em curso. */
  private isBusy(): boolean {
    return this.activeRun !== null || this.isRestoringRemote();
  }

  /**
   * Espera a trava e a restauração ficarem livres, até `CLEAR_WAIT_MS`; `false` quando o limite vence ou a sessão muda.
   */
  private async waitForIdle(session: number): Promise<boolean> {
    let expired = false;
    let handle: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<boolean>((resolve) => {
      handle = setTimeout(() => {
        expired = true;
        resolve(false);
      }, CLEAR_WAIT_MS);
    });
    const idle = (async (): Promise<boolean> => {
      while (!expired && session === this.auth.sessionVersion && this.isBusy()) {
        await (this.activeRun?.catch(() => undefined) ?? this.cloudAutosave.restore());
      }
      return !expired && session === this.auth.sessionVersion;
    })();
    try {
      return await Promise.race([idle, limit]);
    } finally {
      clearTimeout(handle);
    }
  }

  /**
   * Remove apenas o rascunho local cifrado e zera metadados de sync locais (não chama DELETE remoto).
   * Usado após `POST /checklists` (start-new) que já substituiu o current no servidor.
   */
  clearLocalOnly(): Promise<void> {
    this.clearDebounceTimer();
    this.localAutosave.clear();
    this.cloudAutosave.resetSessionState();
    this.lastAutosavedAtSignal.set(null);
    this.markCurrentAsSaved();
    return Promise.resolve();
  }

  /**
   * Acompanha um envio feito fora de `persistCurrent` (subida de edição), marcando como salvo só o que foi enviado: a
   * impressão digital é a de antes do envio. `upload` devolve `null` em falha, ou a função que aplica ao estado o que
   * o servidor acrescentou. Sem alteração durante o envio, o estado já com esse acréscimo fica salvo; com alteração,
   * continua pendente e é reenviado. Só roda dentro de `runExclusive`.
   */
  async trackUpload(
    upload: () => Promise<{
      readonly savedAt: string | null;
      readonly applyServerData: () => void;
    } | null>,
  ): Promise<boolean> {
    const sentFingerprint = this.computeStateFingerprint();
    const hadAnswers = this.hasAnswers();
    const uploaded = await upload();
    if (uploaded === null) {
      return false;
    }
    const isUnchanged = this.computeStateFingerprint() === sentFingerprint;
    uploaded.applyServerData();
    this.lastAutosavedAtSignal.set(uploaded.savedAt);
    if (isUnchanged) {
      this.markCurrentAsSaved();
    } else {
      this.markSaved(sentFingerprint, hadAnswers);
    }
    return true;
  }

  /**
   * Gera ou regenera o link de compartilhamento on-line quando o checklist estiver completo e sincronizado.
   */
  generateShareToken(
    regenerate = false,
    options?: Pick<
      GenerateChecklistShareRequest,
      'expiresPreset' | 'expiresAtUtc' | 'includeProfile' | 'allowPartnerExport'
    >,
  ): Promise<boolean> {
    if (!this.isOnlineMode()) {
      return Promise.resolve(false);
    }
    return this.cloudAutosave.generateShareToken(regenerate, options);
  }

  /**
   * Atualiza rótulo/expiração do link ativo (plano pago).
   */
  updateShareMetadata(payload: UpdateChecklistShareMetadataRequest): Promise<boolean> {
    if (!this.isOnlineMode()) {
      return Promise.resolve(false);
    }
    return this.cloudAutosave.updateShareMetadata(payload);
  }

  /**
   * Revoga o link de compartilhamento on-line do checklist autenticado.
   */
  revokeShareToken(): Promise<boolean> {
    if (!this.isOnlineMode()) {
      return Promise.resolve(false);
    }
    return this.cloudAutosave.revokeShareToken();
  }

  /** Inicia o timer periódico e o listener de `pagehide`, sem duplicá-los. */
  private startTimers(): void {
    if (this.intervalHandle === null) {
      this.intervalHandle = setInterval(() => {
        void this.saveIfDirty();
      }, this.intervalMs);
      this.isRunningSignal.set(true);
    }

    if (typeof window !== 'undefined' && this.pageHideListener === null) {
      this.pageHideListener = () => {
        void this.saveIfDirty();
      };
      window.addEventListener('pagehide', this.pageHideListener);
    }
  }

  /** Cancela o debounce pendente, se houver. */
  private clearDebounceTimer(): void {
    if (this.debounceHandle !== null) {
      clearTimeout(this.debounceHandle);
      this.debounceHandle = null;
    }
  }

  /** Indica se há ao menos uma resposta em memória. */
  private hasAnswers(): boolean {
    return Object.keys(this.checklistState.answers()).length > 0;
  }

  /** Guarda o que foi salvo: a impressão digital e se havia respostas. */
  private markSaved(fingerprint: string, hadAnswers: boolean): void {
    this.lastSavedFingerprintSignal.set(fingerprint);
    this.lastSavedHadAnswers = hadAnswers;
  }

  /** Marca o estado atual como salvo (restauração, limpeza e reset). */
  private markCurrentAsSaved(): void {
    this.markSaved(this.computeStateFingerprint(), this.hasAnswers());
  }

  /** Serializa respostas, navegação e idioma para detectar alterações pendentes. */
  private computeStateFingerprint(): string {
    return checklistFingerprint({
      answers: this.checklistState.answers(),
      viewMode: this.checklistState.viewMode(),
      activeCategoryIndex: this.checklistState.activeCategoryIndex(),
      activeGroupUid: this.checklistState.state().activeGroupUid ?? null,
      language: this.i18n.currentLang(),
    });
  }
}
