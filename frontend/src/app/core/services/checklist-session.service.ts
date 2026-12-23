import { inject, Injectable } from '@angular/core';
import { firstValueFrom, take } from 'rxjs';
import { ChecklistDraft, ChecklistSchema } from '../models';
import { ChecklistVersionType } from '../models/enums';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../repositories/catalog-adapters/catalog-adapter.contract';
import {
  buildCatalogRequestForVersion,
  CHECKLIST_FILLABLE_VERSIONS,
  editionNameKey,
  isFillableVersion,
  resolveVersionType,
} from '../utils/checklist-version.helper';
import { AuthService } from './auth.service';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistAutosaveService } from './checklist-autosave.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistCloudApiService } from './checklist-cloud-api.service';
import { ChecklistCloudAutosaveService } from './checklist-cloud-autosave.service';
import { ChecklistStateService } from './checklist-state.service';
import { I18nService } from './i18n.service';
import { TelemetryService } from './telemetry.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';
import { UserProfileStateService } from './user-profile-state.service';

/** Resultado da subida de edição: feita, cancelada pelo usuário, recusada pela regra ou falha (revertida). */
export type ChecklistUpgradeResult = 'upgraded' | 'cancelled' | 'refused' | 'failed';
/** Resultado do início de um novo preenchimento com confirmação; `unsynced` = recusado por sincronização em erro. */
export type ChecklistStartNewResult = 'started' | 'cancelled' | 'failed' | 'unsynced';
/** Resultado da importação de um rascunho JSON: importada, cancelada na confirmação ou recusada pela regra. */
export type ChecklistImportResult = 'imported' | 'cancelled' | 'refused';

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
  private readonly cloudApi = inject(ChecklistCloudApiService);
  private readonly auth = inject(AuthService);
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
    if (this.checklistState.hasUserContent()) {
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
    return (await this.startNew(versionType)) ? 'started' : 'failed';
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
    // Só carrega o catálogo quando a edição muda; falha de carga não altera nada.
    const switching = versionType !== this.checklistState.versionType();
    const targetSchema = switching ? await this.loadSchema(versionType) : null;
    if (switching && targetSchema === null) {
      return false;
    }
    return this.autosave.runExclusive(() => this.replaceSession(versionType, targetSchema));
  }

  /** Troca a sessão atual por uma vazia; só roda dentro de `runExclusive`. */
  private async replaceSession(
    versionType: ChecklistVersionType,
    targetSchema: ChecklistSchema | null,
  ): Promise<boolean> {
    const mode = this.auth.isAuthenticated() ? 'online' : 'local';
    let createdAnswersJson: string | null = null;
    if (mode === 'online') {
      try {
        const created = await firstValueFrom(this.cloudApi.startNewChecklist({ versionType }));
        createdAnswersJson = created.answersJson;
      } catch {
        this.telemetry.trackEvent('checklist_started_new', {
          mode,
          status: 'error',
          versionType,
        });
        return false;
      }
    }

    this.checklistState.resetAllAnswers();
    // O reset volta a edição para a Mínima: redefine a pedida mesmo quando ela não muda.
    this.checklistState.setVersionType(versionType);
    this.activateTargetEdition(versionType, targetSchema);
    if (createdAnswersJson !== null) {
      this.applyPrefillFromCreated(createdAnswersJson);
    }
    await this.autosave.clearLocalOnly();
    this.telemetry.trackEvent('checklist_started_new', { mode, versionType });
    return true;
  }

  /**
   * Sobe o checklist atual da Mínima para a Completa, mantendo as respostas. Só a Mínima sobe, e depois não há volta.
   * Pede confirmação, salva (PUT com `versionType` e `expectedVersion`, ou autosave local sem login) e, se o salvamento
   * falhar (409, 400, rede), volta tudo para a Mínima (schema, edição e catálogo ativo) sem perder respostas.
   */
  async upgradeVersion(versionType: ChecklistVersionType): Promise<ChecklistUpgradeResult> {
    if (
      versionType !== ChecklistVersionType.Complete ||
      this.checklistState.versionType() !== ChecklistVersionType.Minimal
    ) {
      this.feedbackHost.error(this.i18n.translateUi('checklistUpgradeRefused'));
      return 'refused';
    }

    const completeSchema = await this.loadSchema(versionType);
    if (completeSchema === null) {
      this.feedbackHost.error(this.i18n.translateUi('checklistUpgradeError'));
      return 'failed';
    }
    const newCount = this.countNewQuestions(completeSchema);
    if (!(await this.confirmUpgrade(newCount))) {
      return 'cancelled';
    }

    const previousSchema = this.catalog.current() ?? this.checklistState.schema();
    // Ativar a edição, salvar e (se falhar) reverter ficam sob a mesma trava: nenhum autosave vê o estado intermediário.
    const upgraded = await this.autosave.runExclusive(async (persist) => {
      this.activateEdition(versionType, completeSchema);
      if (await this.saveUpgrade(persist)) {
        return true;
      }
      this.revertToMinimal(previousSchema);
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
   * Importa um rascunho JSON respeitando a regra de edições: Completa sobre Mínima passa pela confirmação de subida
   * (cancelar não muda nada) e Mínima sobre Completa é recusada com aviso, sem chegar ao PUT.
   */
  async importDraft(draft: ChecklistDraft): Promise<ChecklistImportResult> {
    const draftVersion = resolveVersionType(draft.versionType);
    if (draftVersion === null || !isFillableVersion(draftVersion, this.fillableVersions)) {
      this.feedbackHost.error(this.i18n.translateUi('checklistImportEditionUnsupported'));
      return 'refused';
    }
    const currentVersion = this.checklistState.versionType();
    if (
      currentVersion === ChecklistVersionType.Complete &&
      draftVersion === ChecklistVersionType.Minimal
    ) {
      this.feedbackHost.error(this.i18n.translateUi('checklistImportDowngradeRefused'));
      return 'refused';
    }
    const isUpgradeImport =
      currentVersion === ChecklistVersionType.Minimal &&
      draftVersion === ChecklistVersionType.Complete;
    if (isUpgradeImport && !(await this.confirmImportUpgrade())) {
      return 'cancelled';
    }
    await this.checklistState.importDraftWithEdition(draft);
    if (isUpgradeImport) {
      // O PUT só sai com o schema da edição ativo no state (o efeito de recarga do state é assíncrono).
      this.activateLoadedEdition(draftVersion);
    }
    await this.saveImported(isUpgradeImport);
    return 'imported';
  }

  /**
   * Salva o rascunho importado. Completa sobre Mínima com login usa o mesmo caminho da subida (PUT com `versionType` e
   * `mergePrefill`), para o pré-preenchimento do servidor chegar ao cliente; nos demais casos é o autosave normal.
   */
  private async saveImported(isUpgradeImport: boolean): Promise<void> {
    if (isUpgradeImport && this.auth.isAuthenticated()) {
      const saved = await this.autosave.runExclusive((persist) => this.saveUpgrade(persist));
      if (saved) {
        return;
      }
    }
    void this.autosave.saveNow();
  }

  /** Confirmação da importação de uma Completa sobre a Mínima: as respostas atuais são trocadas pelas do arquivo. */
  private confirmImportUpgrade(): Promise<boolean> {
    const edition = this.editionName(ChecklistVersionType.Complete);
    return this.confirm({
      title: this.i18n.translateUi('checklistUpgradeConfirmTitle', { edition }),
      message: this.i18n.translateUi('checklistImportUpgradeConfirmMessage'),
      confirmLabel: this.i18n.translateUi('checklistUpgradeConfirm', { edition }),
      cancelLabel: this.i18n.translateUi('confirmNo'),
    });
  }

  /** Abre a confirmação "não poderá voltar para a Mínima" com o número de perguntas novas. */
  private confirmUpgrade(newCount: number): Promise<boolean> {
    const edition = this.editionName(ChecklistVersionType.Complete);
    return this.confirm({
      title: this.i18n.translateUi('checklistUpgradeConfirmTitle', { edition }),
      message: this.i18n.translateUi('checklistUpgradeConfirmMessage', {
        answered: this.checklistState.answeredItemsCount(),
        newCount,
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

  /** Volta o state, o schema e o catálogo ativo para a Mínima, sem tocar nas respostas. */
  private revertToMinimal(previousSchema: ChecklistSchema | null): void {
    this.catalog.activate(ChecklistVersionType.Minimal);
    this.checklistState.setVersionType(ChecklistVersionType.Minimal);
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
    const saved = await this.cloudAutosave.upgradeEditionOnCloud();
    if (saved === null) {
      return false;
    }
    try {
      this.checklistState.mergePrefill(this.answersPayload.parse(saved.answersJson));
    } catch {
      // Sem o pré-preenchimento do servidor: as respostas mantidas já estão salvas.
    }
    this.autosave.markCleanAfterLocalReset();
    return true;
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
