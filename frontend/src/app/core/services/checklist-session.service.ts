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

/** Espera máxima, em milissegundos, pela gravação do arquivo importado antes de liberar a tela. */
export const IMPORT_SAVE_WAIT_MS = 15_000;

/** Respostas da pessoa na conta, consultadas antes de substituir o registro. */
type AccountAnswers =
  | { readonly status: 'empty' }
  | { readonly status: 'answers'; readonly version: number }
  | { readonly status: 'unavailable' };

/** Por que o registro da conta não pode ser substituído. */
type ReplaceRefusal = 'cancelled' | 'unavailable';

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
    if (this.autosave.syncError()) {
      return 'unsynced';
    }
    // O que for confirmado aqui vale só para a sessão atual.
    const session = this.auth.sessionVersion;
    const hadContent = this.checklistState.hasUserContent();
    if (hadContent) {
      const confirmed = await this.confirm({
        title: this.i18n.translateUi('checklistStartNewConfirmTitle'),
        message: this.startNewMessage(versionType),
        confirmLabel: this.i18n.translateUi('checklistStartNewConfirmYes'),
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
    const started = await this.startSession(
      versionType,
      async () => {
        // Versão da conta que a pessoa viu; lida já com a trava, para o envio desta própria aba não contar como mudança
        // alheia. Sem conteúdo na tela, ou com a conta recarregada depois da confirmação, ela não viu a atual.
        const seenVersion =
          hasSeenAccount && this.autosave.accountReloadCount() === reloadsBefore
            ? this.autosave.remoteVersion()
            : null;
        refusal = await this.refuseReplace(seenVersion);
        return refusal === null;
      },
      session,
    );
    if (started) {
      return 'started';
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
    return this.startSession(versionType);
  }

  /**
   * Corpo de `startNew`. `canReplace`, quando informado, roda sob a trava, imediatamente antes de criar o novo
   * preenchimento; `false` cancela sem mudar nada.
   */
  private async startSession(
    versionType: ChecklistVersionType,
    canReplace?: () => Promise<boolean>,
    session: number = this.auth.sessionVersion,
  ): Promise<boolean> {
    // Só carrega o catálogo quando a edição muda; falha de carga não altera nada.
    const switching = versionType !== this.checklistState.versionType();
    const targetSchema = switching ? await this.loadSchema(versionType) : null;
    if (switching && targetSchema === null) {
      return false;
    }
    return this.autosave.runExclusive(async () => {
      // Sessão trocada durante a confirmação ou a espera: nada de POST em nome da conta seguinte.
      if (session !== this.auth.sessionVersion) {
        return false;
      }
      if (canReplace && !(await canReplace())) {
        return false;
      }
      return session === this.auth.sessionVersion && this.replaceSession(versionType, targetSchema);
    });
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
   * Importa um rascunho JSON respeitando a regra de edições. Mesma edição importa como hoje. Com respostas da pessoa,
   * Completa sobre Mínima ou Simplificada pede a confirmação de subida (cancelar não muda nada); qualquer outra troca é
   * recusada com aviso, sem chegar ao PUT. Sem respostas da pessoa (o pré-preenchimento do perfil não conta), a subida
   * 0→1 ou 4→1 dispensa a confirmação e as demais trocas começam um novo preenchimento na edição do arquivo.
   */
  async importDraft(draft: ChecklistDraft): Promise<ChecklistImportResult> {
    const draftVersion = resolveVersionType(draft.versionType);
    if (draftVersion === null || !isFillableVersion(draftVersion, this.fillableVersions)) {
      this.feedbackHost.error(this.i18n.translateUi('checklistImportEditionUnsupported'));
      return 'refused';
    }
    const currentVersion = this.checklistState.versionType();
    const hasContent = this.checklistState.hasUserContent();
    const sameEdition = draftVersion === currentVersion;
    const isUpgradeImport = isEditionUpgrade(currentVersion, draftVersion);
    if (!sameEdition && hasContent && !isUpgradeImport) {
      this.feedbackHost.error(this.i18n.translateUi('checklistImportDowngradeRefused'));
      return 'refused';
    }
    const session = this.auth.sessionVersion;
    if (isUpgradeImport && hasContent && !(await this.confirmImportUpgrade(currentVersion))) {
      return 'cancelled';
    }
    if (!sameEdition && !isUpgradeImport && !(await this.restartAs(draftVersion))) {
      return 'refused';
    }
    // Sessão trocada no diálogo ou na espera: o arquivo não entra nos dados da conta seguinte.
    if (session !== this.auth.sessionVersion) {
      return 'cancelled';
    }
    await this.checklistState.importDraftWithEdition(draft);
    if (isUpgradeImport) {
      // O PUT só sai com o schema da edição ativo no state (o efeito de recarga do state é assíncrono).
      this.activateLoadedEdition(draftVersion);
    }
    let isDiscarded = false;
    const save = this.saveImportedUnlessDiscarded(isUpgradeImport, () => {
      isDiscarded = true;
    });
    await this.waitForSave(save);
    return isDiscarded ? 'discarded' : 'imported';
  }

  /**
   * Troca o preenchimento sem respostas da pessoa por um novo na edição do arquivo. Com a sincronização em erro,
   * recusa (como em `startNewWithConfirmation`); avisa o motivo quando nada muda.
   */
  private async restartAs(edition: ChecklistVersionType): Promise<boolean> {
    if (this.autosave.syncError()) {
      this.feedbackHost.error(this.i18n.translateUi('checklistStartNewSyncError'));
      return false;
    }
    let isBlockedByAccount = false;
    const started = await this.startSession(edition, async () => {
      isBlockedByAccount = (await this.lookupAccountAnswers()).status !== 'empty';
      return !isBlockedByAccount;
    });
    if (!started) {
      this.feedbackHost.error(
        this.i18n.translateUi(
          isBlockedByAccount ? 'checklistStartNewSyncError' : 'modePickerStartNewError',
        ),
      );
    }
    return started;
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
   * Salva o importado e, se um conflito tiver mantido as respostas da conta, avisa que o arquivo não foi aplicado. O
   * aviso sai mesmo que a resposta ao conflito chegue depois do limite de espera.
   */
  private async saveImportedUnlessDiscarded(
    isUpgradeImport: boolean,
    onDiscarded: () => void,
  ): Promise<void> {
    const reloadsBefore = this.autosave.accountReloadCount();
    await this.saveImported(isUpgradeImport);
    // Com erro de sincronização a recarga falhou: o conteúdo da conta não chegou a ser aplicado.
    if (this.autosave.accountReloadCount() !== reloadsBefore && !this.autosave.syncError()) {
      onDiscarded();
      this.feedbackHost.info(this.i18n.translateUi('importKeptAccount'));
    }
  }

  /**
   * Salva o rascunho importado. Completa sobre Mínima ou Simplificada com login usa o mesmo caminho da subida (PUT com
   * `versionType` e `mergePrefill`), para o pré-preenchimento do servidor chegar ao cliente; nos demais casos é o autosave normal.
   */
  private async saveImported(isUpgradeImport: boolean): Promise<void> {
    if (isUpgradeImport && this.auth.isAuthenticated()) {
      const saved = await this.autosave.runExclusive((persist) => this.saveUpgrade(persist));
      if (saved) {
        return;
      }
    }
    await this.autosave.saveNow();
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
