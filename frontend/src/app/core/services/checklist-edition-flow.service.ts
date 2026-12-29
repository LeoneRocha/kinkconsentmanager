import { BreakpointObserver } from '@angular/cdk/layout';
import { inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { ChecklistViewMode } from '../models';
import { ChecklistVersionType } from '../models/enums';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../repositories';
import { APP_ROUTE_COMMANDS } from '../routes';
import {
  buildCatalogRequestForVersion,
  editionNameKey,
  isEditionUpgrade,
  isFillableVersion,
} from '../utils/checklist-version.helper';
import { AccessibilityService } from './accessibility.service';
import { ChecklistAutosaveService } from './checklist-autosave.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistSessionService } from './checklist-session.service';
import { ChecklistStateService } from './checklist-state.service';
import { I18nService } from './i18n.service';
import { TelemetryService } from './telemetry.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';

/** Abaixo do breakpoint `md` do projeto, o modo sugerido é o Preenchimento Rápido. */
export const HANDSET_MEDIA_QUERY = '(max-width: 767.98px)';

/** Rótulo de "continuar" o preenchimento, por modo. */
export const CONTINUE_IN_MODE_KEYS: Readonly<Record<ChecklistViewMode, string>> = {
  classic: 'modePickerExpressContinueClassic',
  quick_fill: 'modePickerExpressContinueQuickFill',
  stepper: 'modePickerExpressContinueStepper',
  full: 'modePickerExpressContinueFull',
};

/** Selo "Em uso" e progresso de um cartão; `null` quando o trecho não se aplica. */
export interface ChecklistCardProgress {
  readonly inUseLabel: string | null;
  readonly progressText: string | null;
  /** `true` com todas as perguntas respondidas: define a cor e o ícone do selo de progresso. */
  readonly isComplete: boolean;
  /** Estado por extenso ("Completo" ou "Em andamento"). */
  readonly progressStatus: string | null;
  /** Estado e progresso por extenso, para o leitor de tela. */
  readonly progressAria: string | null;
}

/** Tela de onde o preenchimento foi iniciado (telemetria). */
export type ChecklistStartSource = 'mode_selector' | 'dashboard';

/**
 * Orquestra o início do preenchimento no painel inicial e na tela de início do checklist: espera o salvamento voltar,
 * troca de edição com as confirmações da sessão e abre o preenchimento. É fornecido por cada página.
 */
@Injectable()
export class ChecklistEditionFlowService {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly checklistSession = inject(ChecklistSessionService);
  private readonly checklistCatalog = inject(ChecklistCatalogService);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly accessibility = inject(AccessibilityService);
  private readonly i18n = inject(I18nService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);

  /** `true` abaixo do breakpoint de celular. */
  readonly isHandset = toSignal(
    inject(BreakpointObserver)
      .observe(HANDSET_MEDIA_QUERY)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  private readonly preparing = signal<boolean>(true);
  private restoring: Promise<void> | null = null;
  /**
   * Ação em andamento, para não repetir cliques. Não desabilita os botões: o foco precisa voltar ao que abriu o
   * diálogo.
   */
  private isActing = false;

  /** `true` até `prepare` terminar: ações que mudam dados esperam. */
  readonly isPreparing = this.preparing.asReadonly();

  /** Modo sugerido para o aparelho: Preenchimento Rápido no celular, Clássico nos demais. */
  suggestedMode(): ChecklistViewMode {
    return this.isHandset() ? 'quick_fill' : 'classic';
  }

  /** Modo em que se continua um preenchimento: o salvo com ele ou, sem registro, o sugerido para o aparelho. */
  resumeMode(): ChecklistViewMode {
    return this.checklistState.savedViewMode() ?? this.suggestedMode();
  }

  /** Restaura o salvamento uma única vez; falha de restauração não impede o uso. */
  restore(): Promise<void> {
    this.restoring ??= this.autosave.restoreFromAutosave().then(
      () => undefined,
      () => undefined,
    );
    return this.restoring;
  }

  /** Espera o salvamento voltar antes de carregar o schema, para usar a edição salva. */
  async prepare(): Promise<void> {
    try {
      await this.restore();
      if (this.checklistState.schema() === null) {
        this.checklistState.initializeSchema(
          await firstValueFrom(
            this.checklistCatalog.load(
              buildCatalogRequestForVersion(this.catalogRequest, this.checklistState.versionType()),
            ),
          ),
        );
      }
    } catch {
      // Sem schema: o cartão segue sem progresso.
    } finally {
      this.preparing.set(false);
    }
  }

  /** Selo e progresso do preenchimento, para o cartão que o representa. */
  cardProgress(inUse: boolean): ChecklistCardProgress {
    const answered = this.checklistState.answeredItemsCount();
    const total = this.checklistState.totalItemsCount();
    const showProgress = inUse && total > 0;
    const isComplete = showProgress && answered >= total;
    let progressStatus: string | null = null;
    if (showProgress) {
      progressStatus = this.i18n.translateUi(
        isComplete ? 'modePickerProgressDone' : 'modePickerProgressPartial',
      );
    }
    return {
      isComplete,
      progressStatus,
      inUseLabel: inUse ? this.i18n.translateUi('modePickerEditionInUse') : null,
      progressText: showProgress
        ? `${answered} / ${total} (${this.checklistState.progressPercentage()}%)`
        : null,
      progressAria: showProgress
        ? `${progressStatus}: ${this.i18n.translateUi('modePickerEditionProgressAria', { answered, total })}`
        : null,
    };
  }

  /** Executa uma ação de cada vez, ignorando novos cliques enquanto a anterior não termina. */
  async runExclusive(task: () => Promise<void>): Promise<void> {
    if (this.isActing) {
      return;
    }
    this.isActing = true;
    try {
      await task();
    } finally {
      this.isActing = false;
    }
  }

  /** A edição pedida é uma subida: há respostas e a troca mantém o que já foi respondido (0→1 ou 4→1). */
  isUpgradeTo(edition: ChecklistVersionType | null): boolean {
    return (
      edition !== null &&
      this.checklistState.hasUserContent() &&
      isEditionUpgrade(this.checklistState.versionType(), edition)
    );
  }

  /**
   * Abre o preenchimento na edição e no modo pedidos. Na edição em uso, continua sem tocar nas respostas; da Mínima com
   * conteúdo para a Completa, migra (mantém as respostas); nos demais casos de troca, inicia um novo preenchimento com a
   * confirmação da sessão. Cancelar ou falhar não navega.
   */
  async startFilling(
    edition: ChecklistVersionType,
    mode: ChecklistViewMode,
    source: ChecklistStartSource,
  ): Promise<void> {
    await this.restore();
    const current = this.checklistState.versionType();
    const hadContent = this.checklistState.hasUserContent();
    if (edition !== current) {
      const switched = this.isUpgradeTo(edition)
        ? await this.upgrade(edition)
        : await this.replaceEdition(edition, hadContent);
      if (!switched) {
        return;
      }
    } else if (!hadContent) {
      this.trackEditionStarted(edition);
    }
    await this.openFill(mode, source);
  }

  /** "Iniciar novo": recomeça na edição em uso (a sessão pede a confirmação) e abre o preenchimento. */
  async startNew(mode: ChecklistViewMode): Promise<void> {
    await this.restore();
    // Mantém a edição em uso; uma edição que o app não preenche recomeça na Mínima.
    const current = this.checklistState.versionType();
    const result = await this.checklistSession.startNewWithConfirmation(
      isFillableVersion(current) ? current : ChecklistVersionType.Minimal,
    );
    if (result === 'cancelled') {
      return;
    }
    if (result !== 'started') {
      this.showStartNewError(result);
      return;
    }
    const message = this.i18n.translateUi('modePickerStartNewSuccess');
    this.accessibility.announce(message);
    this.showSuccess(message);
    await this.openFill(mode, 'start_new');
  }

  /** Começa do zero na edição pedida, com a confirmação de perda, e abre o preenchimento. */
  async startNewEdition(edition: ChecklistVersionType, mode: ChecklistViewMode): Promise<void> {
    await this.restore();
    if (await this.replaceEdition(edition, this.checklistState.hasUserContent())) {
      await this.openFill(mode, 'start_new');
    }
  }

  /** Sobe para a edição pedida (a sessão confirma, salva e avisa). */
  private async upgrade(edition: ChecklistVersionType): Promise<boolean> {
    const from = this.checklistState.versionType();
    if ((await this.checklistSession.upgradeVersion(edition)) !== 'upgraded') {
      return false;
    }
    this.telemetry.trackEvent('dashboard_checklist_edition_upgraded', { from, to: edition });
    return true;
  }

  /** Começa um preenchimento novo em outra edição; só avisa o sucesso quando havia conteúdo. */
  private async replaceEdition(
    edition: ChecklistVersionType,
    hadContent: boolean,
  ): Promise<boolean> {
    const result = await this.checklistSession.startNewWithConfirmation(edition);
    if (result === 'cancelled') {
      return false;
    }
    if (result !== 'started') {
      this.showStartNewError(result);
      return false;
    }
    if (hadContent) {
      this.showSuccess(
        this.i18n.translateUi('modePickerEditionStartNewSuccess', {
          edition: this.i18n.translateUi(editionNameKey(edition)),
        }),
      );
    }
    this.trackEditionStarted(edition);
    return true;
  }

  /** Confirma o modo, registra a telemetria e abre o preenchimento. */
  private async openFill(
    mode: ChecklistViewMode,
    source: ChecklistStartSource | 'start_new',
  ): Promise<void> {
    this.checklistState.confirmStartMode(mode);
    this.telemetry.trackEvent('checklist_mode_selected', { mode, source });
    await this.router.navigate(APP_ROUTE_COMMANDS.checklistFill);
  }

  /** Registra o início numa edição, só com o número dela. */
  private trackEditionStarted(edition: ChecklistVersionType): void {
    this.telemetry.trackEvent('dashboard_checklist_edition_started', { edition });
  }

  /** Aviso de sucesso. */
  private showSuccess(message: string): void {
    this.feedback.success(message, { actionLabel: this.okLabel(), duration: 4000 });
  }

  /** Avisa que não foi possível iniciar um novo preenchimento, com texto próprio quando falta sincronizar. */
  private showStartNewError(result: 'failed' | 'unsynced'): void {
    const key = result === 'unsynced' ? 'checklistStartNewSyncError' : 'modePickerStartNewError';
    this.feedback.error(this.i18n.translateUi(key), {
      actionLabel: this.okLabel(),
      duration: 5000,
    });
  }

  /** Rótulo do botão dos avisos. */
  private okLabel(): string {
    const resolved = this.i18n.translateUi('notificationOkAction');
    return resolved === 'ui.notificationOkAction' ? 'OK' : resolved;
  }
}
