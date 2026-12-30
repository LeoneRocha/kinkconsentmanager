import { inject, Injectable } from '@angular/core';
import { firstValueFrom, take, timeout } from 'rxjs';
import { ChecklistDraft, ChecklistSchema, CloudChecklistDto } from '../models';
import { ChecklistVersionType } from '../models/enums';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import {
  buildCatalogRequestForVersion,
  CHECKLIST_FILLABLE_VERSIONS,
  editionNameKey,
  isEditionUpgrade,
  isFillableVersion,
  resolveVersionType,
} from '../utils/checklist-version.helper';
import { AuthService } from './auth.service';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistAutosaveService } from './checklist-autosave.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistCloudApiService } from './checklist-cloud-api.service';
import { ChecklistLocalAutosaveService } from './checklist-local-autosave.service';
import { ACCOUNT_WAIT_MS, ChecklistCloudAutosaveService } from './checklist-cloud-autosave.service';
import { ChecklistStateService } from './checklist-state.service';
import { I18nService } from './i18n.service';
import { TelemetryService } from './telemetry.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';
import { UserProfileStateService } from './user-profile-state.service';

/** Resultado da subida de edição: feita, cancelada pelo usuário, recusada pela regra ou falha (revertida). */
export type ChecklistUpgradeResult = 'upgraded' | 'cancelled' | 'refused' | 'failed';
/** Resultado do início de um novo preenchimento com confirmação; `unsynced` = recusado por sincronização em erro. */
export type ChecklistStartNewResult = 'started' | 'cancelled' | 'failed' | 'unsynced';
/**
 * Resultado da importação de um rascunho JSON: importada, cancelada na confirmação, recusada pela regra ou descartada
 * porque, num conflito, a pessoa manteve as respostas da conta.
 */
export type ChecklistImportResult = 'imported' | 'cancelled' | 'refused' | 'discarded';

/**
 * Espera máxima, em milissegundos, da importação: pela trava do autosave (sem ela, desiste sem mudar nada) e, depois,
 * pela gravação do arquivo (passado o limite, só libera a tela).
 */
export const IMPORT_SAVE_WAIT_MS = 15_000;

/** Início de preenchimento dentro da importação; `busy` = a trava não veio a tempo e nada mudou. */
type LockedStartResult = ChecklistStartNewResult | 'busy';

/** O arquivo pode ser aplicado sobre o preenchimento atual (`ready`) ou sobre o que acabou de começar (`restarted`). */
type ImportTarget = 'ready' | 'restarted';

/** Respostas da pessoa na conta, consultadas antes de substituir o registro. */
type AccountAnswers =
  | { readonly status: 'empty' }
  | { readonly status: 'answers'; readonly version: number }
  | { readonly status: 'unavailable' };

/** Por que o registro da conta não pode ser substituído. */
type ReplaceRefusal = 'cancelled' | 'unavailable';

/** Textos do diálogo de confirmação da perda do preenchimento atual. */
interface LossConfirmation {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
}

/** Ícone dos diálogos de confirmação de edição. */
const EDITION_CONFIRM_ICON = 'fa-solid fa-layer-group';

/**
 * Ciclo de vida da sessão de preenchimento (iniciar novo / substituir current).
 * Ponto único para evoluir de limite=1 (free) para histórico multi-checklist.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistSessionService {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly localAutosave = inject(ChecklistLocalAutosaveService);
  private readonly cloudApi = inject(ChecklistCloudApiService);
  private readonly auth = inject(AuthService);
  private readonly scopedStorage = inject(ScopedStorageMaintenanceService);
  private readonly telemetry = inject(TelemetryService);
  private readonly answersPayload = inject(ChecklistAnswersPayloadService);
  private readonly profileState = inject(UserProfileStateService);
  private readonly catalog = inject(ChecklistCatalogService);
  private readonly cloudAutosave = inject(ChecklistCloudAutosaveService);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  private readonly fillableVersions = inject(CHECKLIST_FILLABLE_VERSIONS);

  /**
   * Limpa caches e armazenamentos de sessão de preenchimento e perfil no logout/exclusão.
   */
  clearSessionCaches(): void {
    this.autosave.handleLogoutCleanup();
    this.profileState.clearCache();
  }

  /** Apaga o rascunho e o cache de perfil de uma conta cuja sessão terminou com outra já ativa. */
  eraseSignedOutData(userId: number): void {
    this.autosave.eraseSignedOutData(userId);
  }

  /** Apaga do navegador tudo que está no escopo de uma conta excluída. */
  purgeAccountStorage(userId: number): void {
    this.scopedStorage.purgeUserScope(userId);
  }

  /**
   * Pede confirmação (quando há conteúdo além do pré-preenchimento) e inicia um novo preenchimento da edição
   * informada. O progresso e as respostas atuais são perdidos. Com a sincronização em erro, recusa (`unsynced`): pode
   * haver no servidor um checklist que este aparelho não conhece.
   */
  async startNewWithConfirmation(
    versionType: ChecklistVersionType,
  ): Promise<ChecklistStartNewResult> {
    const result = await this.startNewConfirmingLoss(versionType, {
      title: this.i18n.translateUi('checklistStartNewConfirmTitle'),
      message: this.startNewMessage(versionType),
      confirmLabel: this.i18n.translateUi('checklistStartNewConfirmYes'),
    });
    // Sem limite de espera pela trava, `busy` não acontece.
    return result === 'busy' ? 'failed' : result;
  }

  /**
   * Corpo de `startNewWithConfirmation`, com os textos da primeira confirmação informados por quem chama. `lockLimitMs`
   * limita a espera pela trava (ver `startSession`).
   */
  private async startNewConfirmingLoss(
    versionType: ChecklistVersionType,
    confirmation: LossConfirmation,
    lockLimitMs?: number,
  ): Promise<LockedStartResult> {
    if (this.autosave.syncError()) {
      return 'unsynced';
    }
    // O que for confirmado aqui vale só para a sessão atual.
    const session = this.auth.sessionVersion;
    const hadContent = this.checklistState.hasUserContent();
    if (hadContent) {
      const confirmed = await this.confirm({
        ...confirmation,
        cancelLabel: this.i18n.translateUi('confirmNo'),
        danger: true,
      });
      if (!confirmed) {
        return 'cancelled';
      }
    }
    const hasSeenAccount = hadContent && this.autosave.isAccountChecked();
    const reloadsBefore = this.autosave.accountReloadCount();
    let refusal: ReplaceRefusal | null = null;
    const outcome = await this.startSession(versionType, {
      session,
      lockLimitMs,
      canReplace: async () => {
        // Versão da conta que a pessoa viu; lida já com a trava, para o envio desta própria aba não contar como mudança
        // alheia. Sem conteúdo na tela, ou com a conta recarregada depois da confirmação, ela não viu a atual.
        const seenVersion =
          hasSeenAccount && this.autosave.accountReloadCount() === reloadsBefore
            ? this.autosave.remoteVersion()
            : null;
        refusal = await this.refuseReplace(seenVersion);
        return refusal === null;
      },
    });
    if (outcome !== 'failed') {
      return outcome;
    }
    if (session !== this.auth.sessionVersion) {
      return 'cancelled';
    }
    if (refusal === null) {
      return 'failed';
    }
    return refusal === 'cancelled' ? 'cancelled' : 'unsynced';
  }

  /**
   * Antes de substituir o registro da conta: se ela tem respostas que a tela não mostrou (outro aparelho, versão
   * diferente ou conteúdo ilegível), pede uma confirmação própria; depois do sim, confere se a conta não mudou.
   * `null` = pode substituir.
   */
  private async refuseReplace(seenVersion: number | null): Promise<ReplaceRefusal | null> {
    const account = await this.lookupAccountAnswers();
    if (account.status === 'unavailable') {
      return 'unavailable';
    }
    if (account.status === 'empty' || account.version === seenVersion) {
      return null;
    }
    const confirmed = await this.confirm({
      title: this.i18n.translateUi('checklistStartNewConfirmTitle'),
      message: this.i18n.translateUi('checklistStartNewUnseenMessage'),
      confirmLabel: this.i18n.translateUi('checklistStartNewConfirmYes'),
      cancelLabel: this.i18n.translateUi('confirmNo'),
      danger: true,
    });
    return confirmed ? this.refuseReplace(account.version) : 'cancelled';
  }

  /** Aviso de perda das respostas; trocando de edição, a mensagem diz em qual o novo preenchimento começa. */
  private startNewMessage(versionType: ChecklistVersionType): string {
    if (versionType === this.checklistState.versionType()) {
      return this.i18n.translateUi('checklistStartNewConfirmMessage');
    }
    return this.i18n.translateUi('checklistEditionStartNewConfirmMessage', {
      edition: this.editionName(versionType),
    });
  }

  /** Nome traduzido da edição. */
  private editionName(versionType: ChecklistVersionType): string {
    return this.i18n.translateUi(editionNameKey(versionType));
  }

  /**
   * Cria um novo preenchimento da edição pedida (logado: current vazio no servidor, substituindo o anterior quando o
   * plano está no limite) e só então descarta o local; se a criação falhar, nada muda. Roda sob a mesma trava do
   * autosave. Sem confirmação: quem chama já a pediu (ver `startNewWithConfirmation`).
   * @returns `true` quando a sessão ficou pronta para um novo preenchimento.
   */
  async startNew(versionType: ChecklistVersionType): Promise<boolean> {
    return (await this.startSession(versionType)) === 'started';
  }

  /**
   * Corpo de `startNew`. `canReplace`, quando informado, roda sob a trava, imediatamente antes de criar o novo
   * preenchimento; `false` cancela sem mudar nada. Com `lockLimitMs`, desiste (`busy`) se a trava não vier a tempo;
   * o limite não vale para o que roda depois de obtê-la.
   */
  private async startSession(
    versionType: ChecklistVersionType,
    options: {
      readonly canReplace?: () => Promise<boolean>;
      readonly session?: number;
      readonly lockLimitMs?: number;
    } = {},
  ): Promise<'started' | 'failed' | 'busy'> {
    const { canReplace, lockLimitMs, session = this.auth.sessionVersion } = options;
    // Só carrega o catálogo quando a edição muda; falha de carga não altera nada.
    const switching = versionType !== this.checklistState.versionType();
    const targetSchema = switching ? await this.loadSchema(versionType) : null;
    if (switching && targetSchema === null) {
      return 'failed';
    }
    const replace = async (): Promise<boolean> => {
      // Sessão trocada durante a confirmação ou a espera: nada de POST em nome da conta seguinte.
      if (session !== this.auth.sessionVersion) {
        return false;
      }
      if (canReplace && !(await canReplace())) {
        return false;
      }
      return session === this.auth.sessionVersion && this.replaceSession(versionType, targetSchema);
    };
    const run =
      lockLimitMs === undefined
        ? { done: this.autosave.runExclusive(replace) }
        : await this.autosave.runExclusiveWithin(lockLimitMs, replace);
    if (run === null) {
      return 'busy';
    }
    return (await run.done) ? 'started' : 'failed';
  }

  /** Troca a sessão atual por uma vazia; só roda dentro de `runExclusive`. */
  private async replaceSession(
    versionType: ChecklistVersionType,
    targetSchema: ChecklistSchema | null,
  ): Promise<boolean> {
    const mode = this.auth.isAuthenticated() ? 'online' : 'local';
    const session = this.auth.sessionVersion;
    let created: CloudChecklistDto | null = null;
    if (mode === 'online') {
      try {
        created = await firstValueFrom(this.cloudApi.startNewChecklist({ versionType }));
      } catch {
        this.telemetry.trackEvent('checklist_started_new', {
          mode,
          status: 'error',
          versionType,
        });
        return false;
      }
      // Resposta de uma sessão encerrada: não toca no que está na tela.
      if (session !== this.auth.sessionVersion) {
        return false;
      }
    }

    this.checklistState.resetAllAnswers();
    // O reset volta a edição para a Mínima: redefine a pedida mesmo quando ela não muda.
    this.checklistState.setVersionType(versionType);
    this.activateTargetEdition(versionType, targetSchema);
    if (created !== null) {
      this.applyPrefillFromCreated(created.answersJson);
    }
    // A limpeza apaga o rascunho do dono atual: precisa vir antes de soltá-lo.
    const clearing = this.autosave.clearLocalOnly();
    if (mode === 'local') {
      // Preenchimento novo de visitante: não é mais da conta cuja sessão terminou.
      this.localAutosave.releaseOwner();
    }
    await clearing;
    if (created !== null) {
      // Depois da limpeza (que zera a versão): a primeira gravação já leva a versão do registro recém-criado.
      this.cloudAutosave.adoptStartedVersion(created.version);
    }
    this.telemetry.trackEvent('checklist_started_new', { mode, versionType });
    return true;
  }

  /**
   * Sobe o checklist atual para a Completa (0→1 ou 4→1), mantendo as respostas. Depois não há volta.
   * Pede confirmação, salva (PUT com `versionType` e `expectedVersion`, ou autosave local sem login) e, se o salvamento
   * falhar (409, 400, rede), volta tudo para a edição de origem (schema, edição e catálogo ativo) sem perder respostas.
   */
  async upgradeVersion(versionType: ChecklistVersionType): Promise<ChecklistUpgradeResult> {
    const sourceEdition = this.checklistState.versionType();
    if (!isEditionUpgrade(sourceEdition, versionType)) {
      this.feedbackHost.error(this.i18n.translateUi('checklistUpgradeRefused'));
      return 'refused';
    }

    const completeSchema = await this.loadSchema(versionType);
    if (completeSchema === null) {
      this.feedbackHost.error(this.i18n.translateUi('checklistUpgradeError'));
      return 'failed';
    }
    const newCount = this.countNewQuestions(completeSchema);
    const session = this.auth.sessionVersion;
    if (
      !(await this.confirmUpgrade(newCount, sourceEdition)) ||
      session !== this.auth.sessionVersion
    ) {
      return 'cancelled';
    }

    const previousSchema = this.catalog.current() ?? this.checklistState.schema();
    // Ativar a edição, salvar e (se falhar) reverter ficam sob a mesma trava: nenhum autosave vê o estado intermediário.
    const upgraded = await this.autosave.runExclusive(async (persist) => {
      this.activateEdition(versionType, completeSchema);
      if (await this.saveUpgrade(persist)) {
        return true;
      }
      this.revertTo(sourceEdition, previousSchema);
      return false;
    });
    if (upgraded) {
      this.feedbackHost.success(
        this.i18n.translateUi('checklistUpgradeSuccess', {
          edition: this.editionName(versionType),
        }),
      );
      this.telemetry.trackEvent('checklist_upgraded', { newCount });
      return 'upgraded';
    }

    this.feedbackHost.error(this.i18n.translateUi('checklistUpgradeError'));
    return 'failed';
  }

  /**
   * Importa um rascunho JSON respeitando a regra de edições. Arquivo sem nenhuma resposta aproveitável no catálogo da
   * edição dele é recusado antes de qualquer diálogo, envio ou limpeza. Com respostas da pessoa, sempre há confirmação
   * (cancelar não muda nada): na mesma edição, a de troca das respostas; Completa sobre Mínima ou Simplificada, a de
   * subida; nas demais trocas, a de perda do preenchimento atual, que começa um novo na edição do arquivo e o aplica
   * (se ele não puder começar, nada muda e o motivo é avisado). Sem respostas da pessoa (o pré-preenchimento do perfil
   * não conta), não há confirmação: a subida 0→1 ou 4→1 é direta e as demais trocas começam um novo preenchimento na
   * edição do arquivo. Se um envio anterior segurar a trava do autosave por mais de `IMPORT_SAVE_WAIT_MS`, desiste de
   * vez, sem aplicar nem enviar nada; depois de um novo preenchimento já criado, espera o quanto for preciso.
   */
  async importDraft(draft: ChecklistDraft): Promise<ChecklistImportResult> {
    const draftVersion = resolveVersionType(draft.versionType);
    if (draftVersion === null || !isFillableVersion(draftVersion, this.fillableVersions)) {
      this.feedbackHost.error(this.i18n.translateUi('checklistImportEditionUnsupported'));
      return 'refused';
    }
    const session = this.auth.sessionVersion;
    if (!(await this.hasImportableFile(draft, draftVersion))) {
      return 'refused';
    }
    // Sessão trocada na carga do catálogo: nem diálogo nem novo preenchimento em nome da conta seguinte.
    if (session !== this.auth.sessionVersion) {
      return 'cancelled';
    }
    const currentVersion = this.checklistState.versionType();
    const isUpgradeImport = isEditionUpgrade(currentVersion, draftVersion);
    const preparation = await this.prepareImport(currentVersion, draftVersion);
    if (preparation === 'cancelled' || preparation === 'refused') {
      return preparation;
    }
    // Sessão trocada no diálogo ou na espera: o arquivo não entra nos dados da conta seguinte.
    if (session !== this.auth.sessionVersion) {
      return 'cancelled';
    }
    return this.applyImported(draft, draftVersion, session, {
      isUpgradeImport,
      target: preparation,
    });
  }

  /**
   * Aplica o arquivo e o grava sob a trava do autosave: um envio em voo termina antes (e um conflito dele é respondido
   * antes), senão a resposta dele trocaria o conteúdo recém-importado. Se esse conflito mantiver as respostas da conta,
   * o arquivo não é aplicado. As duas esperas têm limite: sem a trava, desiste sem aplicar (salvo com o preenchimento
   * novo já criado, `restarted`); pela gravação, só libera a tela (`waitForSave`).
   */
  private async applyImported(
    draft: ChecklistDraft,
    fileEdition: ChecklistVersionType,
    session: number,
    {
      isUpgradeImport,
      target,
    }: { readonly isUpgradeImport: boolean; readonly target: ImportTarget },
  ): Promise<ChecklistImportResult> {
    const reloadsBefore = this.autosave.accountReloadCount();
    let result: ChecklistImportResult = 'imported';
    let markApplied!: () => void;
    const applied = new Promise<void>((resolve) => {
      markApplied = resolve;
    });
    const apply = async (persist: () => Promise<boolean>): Promise<void> => {
      try {
        if (session !== this.auth.sessionVersion) {
          result = 'cancelled';
          return;
        }
        if (this.reportIfAccountKept(reloadsBefore)) {
          result = 'discarded';
          return;
        }
        await this.checklistState.importDraftWithEdition(draft);
        if (isUpgradeImport) {
          // O PUT só sai com o schema da edição ativo no state (o efeito de recarga do state é assíncrono).
          this.activateLoadedEdition(fileEdition);
        }
      } finally {
        markApplied();
      }
      const reloadsBeforeSave = this.autosave.accountReloadCount();
      await this.saveImported(isUpgradeImport, persist);
      if (this.reportIfAccountKept(reloadsBeforeSave)) {
        result = 'discarded';
      }
    };
    const run =
      target === 'restarted'
        ? { done: this.autosave.runExclusive(apply) }
        : await this.autosave.runExclusiveWithin(IMPORT_SAVE_WAIT_MS, apply);
    if (run === null) {
      return this.refuseBusyImport();
    }
    await Promise.race([applied, run.done]);
    await this.waitForSave(run.done);
    return result;
  }

  /** Avisa que o salvamento anterior não terminou a tempo e que nada foi importado. */
  private refuseBusyImport(): 'refused' {
    this.feedbackHost.error(this.i18n.translateUi('checklistImportWaitTimeout'));
    return 'refused';
  }

  /**
   * Indica que um conflito manteve as respostas da conta desde `reloadsBefore` e avisa que o arquivo não foi aplicado.
   * O aviso sai mesmo que a resposta ao conflito chegue depois do limite de espera.
   */
  private reportIfAccountKept(reloadsBefore: number): boolean {
    // Com erro de sincronização a recarga falhou: o conteúdo da conta não chegou a ser aplicado.
    if (this.autosave.accountReloadCount() === reloadsBefore || this.autosave.syncError()) {
      return false;
    }
    this.feedbackHost.info(this.i18n.translateUi('importKeptAccount'));
    return true;
  }

  /**
   * Indica se o arquivo tem ao menos uma resposta aproveitável no catálogo da edição dele, carregado sem ativá-lo; avisa
   * o motivo quando não tem ou quando o catálogo não carrega.
   */
  private async hasImportableFile(
    draft: ChecklistDraft,
    fileEdition: ChecklistVersionType,
  ): Promise<boolean> {
    const schema = await this.loadSchema(fileEdition);
    if (schema === null) {
      this.feedbackHost.error(this.i18n.translateUi('loadingError'));
      return false;
    }
    if (!this.checklistState.hasImportableAnswers(draft, schema)) {
      this.feedbackHost.error(this.i18n.translateUi('checklistImportEmptyRefused'));
      return false;
    }
    return true;
  }

  /**
   * Confirma a troca do que está na tela e, quando a edição do arquivo exige, começa o novo preenchimento; `ready` ou
   * `restarted` quando o arquivo já pode ser aplicado.
   */
  private async prepareImport(
    sourceEdition: ChecklistVersionType,
    fileEdition: ChecklistVersionType,
  ): Promise<ImportTarget | 'cancelled' | 'refused'> {
    const hasContent = this.checklistState.hasUserContent();
    if (sourceEdition === fileEdition) {
      return !hasContent || (await this.confirmImportSameEdition()) ? 'ready' : 'cancelled';
    }
    if (isEditionUpgrade(sourceEdition, fileEdition)) {
      return !hasContent || (await this.confirmImportUpgrade(sourceEdition))
        ? 'ready'
        : 'cancelled';
    }
    return hasContent
      ? this.restartReplacingAnswers(sourceEdition, fileEdition)
      : this.restartAs(fileEdition);
  }

  /**
   * Troca o preenchimento sem respostas da pessoa por um novo na edição do arquivo. Com a sincronização em erro,
   * recusa (como em `startNewWithConfirmation`); avisa o motivo quando nada muda.
   */
  private async restartAs(edition: ChecklistVersionType): Promise<'restarted' | 'refused'> {
    if (this.autosave.syncError()) {
      this.feedbackHost.error(this.i18n.translateUi('checklistStartNewSyncError'));
      return 'refused';
    }
    let isBlockedByAccount = false;
    const outcome = await this.startSession(edition, {
      lockLimitMs: IMPORT_SAVE_WAIT_MS,
      canReplace: async () => {
        isBlockedByAccount = (await this.lookupAccountAnswers()).status !== 'empty';
        return !isBlockedByAccount;
      },
    });
    if (outcome === 'busy') {
      return this.refuseBusyImport();
    }
    if (outcome === 'failed') {
      this.feedbackHost.error(
        this.i18n.translateUi(
          isBlockedByAccount ? 'checklistStartNewSyncError' : 'modePickerStartNewError',
        ),
      );
      return 'refused';
    }
    return 'restarted';
  }

  /**
   * Troca o preenchimento com respostas da pessoa por um novo na edição do arquivo, depois de confirmar a perda; avisa o
   * motivo quando o novo preenchimento não pôde começar.
   */
  private async restartReplacingAnswers(
    sourceEdition: ChecklistVersionType,
    fileEdition: ChecklistVersionType,
  ): Promise<'restarted' | 'cancelled' | 'refused'> {
    const result = await this.startNewConfirmingLoss(
      fileEdition,
      {
        title: this.i18n.translateUi('checklistImportReplaceConfirmTitle'),
        message: this.i18n.translateUi('checklistImportReplaceConfirmMessage', {
          fileEdition: this.editionName(fileEdition),
          sourceEdition: this.editionName(sourceEdition),
        }),
        confirmLabel: this.i18n.translateUi('checklistImportReplaceConfirmYes'),
      },
      IMPORT_SAVE_WAIT_MS,
    );
    if (result === 'started') {
      return 'restarted';
    }
    if (result === 'cancelled') {
      return result;
    }
    if (result === 'busy') {
      return this.refuseBusyImport();
    }
    this.feedbackHost.error(
      this.i18n.translateUi(
        result === 'unsynced' ? 'checklistStartNewSyncError' : 'modePickerStartNewError',
      ),
    );
    return 'refused';
  }

  /**
   * Consulta a conta de novo antes de substituir o registro: outro aparelho pode ter respondido depois da última
   * consulta desta aba. Conteúdo ilegível conta como "há respostas". Visitante não consulta.
   */
  private async lookupAccountAnswers(): Promise<AccountAnswers> {
    if (!this.auth.isAuthenticated()) {
      return { status: 'empty' };
    }
    try {
      const remote = await firstValueFrom(
        this.cloudApi.getCurrentChecklist().pipe(timeout({ first: ACCOUNT_WAIT_MS })),
      );
      return remote !== null && this.answersPayload.hasStoredUserAnswers(remote.answersJson)
        ? { status: 'answers', version: remote.version }
        : { status: 'empty' };
    } catch {
      return { status: 'unavailable' };
    }
  }

  /**
   * Salva o rascunho importado; só roda dentro de `runExclusive`. Completa sobre Mínima ou Simplificada com login usa o
   * mesmo caminho da subida (PUT com `versionType` e `mergePrefill`), para o pré-preenchimento do servidor chegar ao
   * cliente; nos demais casos é o salvamento comum, que não sai enquanto a conta está sendo restaurada.
   */
  private async saveImported(
    isUpgradeImport: boolean,
    persist: () => Promise<boolean>,
  ): Promise<void> {
    if (isUpgradeImport && this.auth.isAuthenticated() && (await this.saveUpgrade(persist))) {
      return;
    }
    if (this.autosave.isOnlineMode() && this.autosave.isRestoringRemote()) {
      return;
    }
    await persist();
  }

  /**
   * Espera a gravação terminar, para a tela de preenchimento não consultar a conta com o envio em voo, mas nunca além
   * de `IMPORT_SAVE_WAIT_MS`: passado o limite, a gravação segue sozinha, com as respostas em memória.
   */
  private async waitForSave(save: Promise<void>): Promise<void> {
    let handle: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<void>((resolve) => {
      handle = setTimeout(resolve, IMPORT_SAVE_WAIT_MS);
    });
    try {
      await Promise.race([save, limit]);
    } finally {
      clearTimeout(handle);
    }
  }

  /** Confirmação da importação na mesma edição: o registro é só atualizado, e o link compartilhado continua. */
  private confirmImportSameEdition(): Promise<boolean> {
    return this.confirm({
      title: this.i18n.translateUi('checklistImportSameEditionConfirmTitle'),
      message: this.i18n.translateUi('checklistImportSameEditionConfirmMessage'),
      confirmLabel: this.i18n.translateUi('checklistImportReplaceConfirmYes'),
      cancelLabel: this.i18n.translateUi('confirmNo'),
      danger: true,
    });
  }

  /** Confirmação da importação de uma Completa sobre a edição de origem: as respostas atuais são trocadas pelas do arquivo. */
  private confirmImportUpgrade(sourceEdition: ChecklistVersionType): Promise<boolean> {
    const edition = this.editionName(ChecklistVersionType.Complete);
    return this.confirm({
      title: this.i18n.translateUi('checklistUpgradeConfirmTitle', { edition }),
      message: this.i18n.translateUi('checklistImportUpgradeConfirmMessage', {
        sourceEdition: this.editionName(sourceEdition),
      }),
      confirmLabel: this.i18n.translateUi('checklistUpgradeConfirm', { edition }),
      cancelLabel: this.i18n.translateUi('confirmNo'),
      danger: true,
    });
  }

  /** Abre a confirmação "não poderá voltar para a edição de origem" com o número de perguntas novas. */
  private confirmUpgrade(newCount: number, sourceEdition: ChecklistVersionType): Promise<boolean> {
    const edition = this.editionName(ChecklistVersionType.Complete);
    return this.confirm({
      title: this.i18n.translateUi('checklistUpgradeConfirmTitle', { edition }),
      message: this.i18n.translateUi('checklistUpgradeConfirmMessage', {
        answered: this.checklistState.answeredItemsCount(),
        newCount,
        sourceEdition: this.editionName(sourceEdition),
      }),
      confirmLabel: this.i18n.translateUi('checklistUpgradeConfirm', { edition }),
      cancelLabel: this.i18n.translateUi('confirmNo'),
    });
  }

  /** Abre o diálogo de confirmação; falha do diálogo conta como cancelamento. */
  private async confirm(request: {
    readonly title: string;
    readonly message: string;
    readonly confirmLabel: string;
    readonly cancelLabel: string;
    readonly danger?: boolean;
  }): Promise<boolean> {
    try {
      return await firstValueFrom(
        this.feedbackHost.confirm({ ...request, icon: EDITION_CONFIRM_ICON }).pipe(take(1)),
      );
    } catch {
      return false;
    }
  }

  /** Perguntas que a Completa tem e o catálogo em uso (Mínima) não tem. */
  private countNewQuestions(completeSchema: ChecklistSchema): number {
    const currentIds = new Set(
      (this.checklistState.schema()?.groups ?? []).flatMap((group) =>
        group.items.map((item) => item.id),
      ),
    );
    return completeSchema.groups
      .flatMap((group) => group.items)
      .filter((item) => !currentIds.has(item.id)).length;
  }

  /** Carrega (cache) o catálogo da edição sem ativá-la; `null` em falha. */
  private async loadSchema(versionType: ChecklistVersionType): Promise<ChecklistSchema | null> {
    try {
      return await firstValueFrom(
        this.catalog.load(buildCatalogRequestForVersion(this.catalogRequest, versionType)),
      );
    } catch {
      return null;
    }
  }

  /** Aplica ao state o catálogo da edição já carregada e ativa no catálogo (`importDraftWithEdition` o deixa ativo). */
  private activateLoadedEdition(versionType: ChecklistVersionType): void {
    const schema = this.catalog.current();
    if (schema !== null && (schema.versionType ?? ChecklistVersionType.Minimal) === versionType) {
      this.checklistState.initializeSchema(schema);
    }
  }

  /** Ativa a edição carregada para o novo preenchimento; sem schema (edição inalterada) não faz nada. */
  private activateTargetEdition(
    versionType: ChecklistVersionType,
    schema: ChecklistSchema | null,
  ): void {
    if (schema !== null) {
      this.activateEdition(versionType, schema);
    }
  }

  /** Ativa a edição no catálogo, aplica o schema dela ao state e define o `versionType` do checklist. */
  private activateEdition(versionType: ChecklistVersionType, schema: ChecklistSchema): void {
    this.catalog.activate(versionType);
    this.checklistState.initializeSchema(schema);
    this.checklistState.setVersionType(versionType);
  }

  /** Volta o state, o schema e o catálogo ativo para a edição de origem, sem tocar nas respostas. */
  private revertTo(
    sourceEdition: ChecklistVersionType,
    previousSchema: ChecklistSchema | null,
  ): void {
    this.catalog.activate(sourceEdition);
    this.checklistState.setVersionType(sourceEdition);
    if (previousSchema !== null) {
      this.checklistState.initializeSchema(previousSchema);
    }
  }

  /**
   * Salva a subida: PUT com `versionType: 1` (logado) ou salvamento local sem trava (visitante); `true` quando gravou.
   * Só roda dentro de `runExclusive`.
   */
  private async saveUpgrade(persist: () => Promise<boolean>): Promise<boolean> {
    if (!this.auth.isAuthenticated()) {
      return persist();
    }
    return this.autosave.trackUpload(async () => {
      const saved = await this.cloudAutosave.upgradeEditionOnCloud();
      if (saved === null) {
        return null;
      }
      return {
        savedAt: saved.updatedAt || saved.clientUpdatedAtUtc || null,
        applyServerData: () => this.mergeServerPrefill(saved.answersJson),
      };
    });
  }

  /** Acrescenta o pré-preenchimento que o servidor criou na subida de edição; falhas não bloqueiam. */
  private mergeServerPrefill(answersJson: string): void {
    try {
      this.checklistState.mergePrefill(this.answersPayload.parse(answersJson));
    } catch {
      // Sem o pré-preenchimento do servidor: as respostas enviadas já estão salvas.
    }
  }

  /**
   * Aplica o pré-preenchimento do perfil (origem `prefilled`) em estado vazio; falhas não bloqueiam.
   */
  private applyPrefillFromCreated(answersJson: string): void {
    try {
      this.checklistState.applyPrefill(this.answersPayload.parse(answersJson));
    } catch {
      // Sem pré-preenchimento: o usuário segue com o checklist vazio.
    }
  }
}
