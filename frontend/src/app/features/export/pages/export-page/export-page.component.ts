import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { firstValueFrom, take } from 'rxjs';
import {
  ChecklistSchema,
  ExportFormat,
  ExportResult,
  ResolvedPreviewTexts,
  ResolvedProfileExportSection,
  UserProfileDto,
} from '../../../../core/models';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../../../../core/repositories';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../../../../core/repositories/user-preferences.repository';
import { buildCatalogRequestForVersion } from '../../../../core/utils/checklist-version.helper';
import {
  resolveResultsAnswers,
  resolveResultsSchema,
} from '../../../../core/utils/results-view.helper';
import { APP_ROUTE_COMMANDS, APP_ROUTE_URLS } from '../../../../core/routes';
import {
  AuthService,
  BackgroundTaskWorkerService,
  ChecklistAutosaveService,
  ChecklistStateService,
  I18nService,
  ProfileApiService,
  TelemetryService,
  UiFeedbackHostService,
  UserProfileStateService,
  ChecklistCatalogService,
} from '../../../../core/services';
import {
  ExportPreviewLayout,
  FullGridPreviewComponent,
  ProfileInterestsPreviewComponent,
  ReadAloudButtonComponent,
} from '../../../../shared/components';
import { ExportActionsToolbarComponent } from '../../components/export-actions-toolbar';
import { ExportBackupComponent } from '../../components/export-backup';
import {
  ExportSharePanelComponent,
  ShareGeneratePayload,
  ShareMetadataSavePayload,
} from '../../components/export-share-panel';
import {
  ChecklistFlattenService,
  CsvExportService,
  JsonDraftService,
  PdfExportService,
  PngExportService,
  XlsxExportService,
} from '../../services';
import { buildProfileExportSection, onExportSettled, resolveExportErrorText } from '../../utils';

/** Página inteligente para revisar o checklist concluído, exportá-lo em vários formatos, restaurar rascunhos e gerenciar o compartilhamento. */
@Component({
  selector: 'app-export-page',
  imports: [
    MatButtonModule,
    MatProgressSpinnerModule,
    ExportActionsToolbarComponent,
    ExportBackupComponent,
    ExportSharePanelComponent,
    FullGridPreviewComponent,
    ProfileInterestsPreviewComponent,
    ReadAloudButtonComponent,
  ],
  templateUrl: './export-page.component.html',
  styleUrl: './export-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExportPageComponent implements OnInit {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly auth = inject(AuthService);
  private readonly profileApi = inject(ProfileApiService);
  private readonly profileState = inject(UserProfileStateService);
  private readonly backgroundWorker = inject(BackgroundTaskWorkerService);
  private readonly i18n = inject(I18nService);
  private readonly checklistCatalog = inject(ChecklistCatalogService);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly userPreferences = inject(USER_PREFERENCES_REPOSITORY_TOKEN);
  private readonly checklistFlatten = inject(ChecklistFlattenService);
  private readonly pngExport = inject(PngExportService);
  private readonly pdfExport = inject(PdfExportService);
  private readonly jsonDraft = inject(JsonDraftService);
  private readonly csvExport = inject(CsvExportService);
  private readonly xlsxExport = inject(XlsxExportService);

  /** Contêiner capturado na exportação em PNG. */
  private readonly pngCaptureContainer = viewChild<ElementRef<HTMLElement>>('pngCaptureContainer');
  /** Data de geração exibida na pré-visualização. */
  private readonly generatedAtDate = new Date();

  /** Indica se o schema está sendo carregado. */
  protected readonly isLoadingSchema = signal<boolean>(false);
  /** Indica falha na carga do schema. */
  protected readonly loadError = signal<boolean>(false);
  /** Formato de exportação em andamento, ou `null` quando ocioso. */
  protected readonly busyFormat = signal<ExportFormat | null>(null);
  /** Layout escolhido, o último salvo no escopo ativo (relido quando a conta muda); `null` se nunca escolheu. */
  protected readonly previewLayout = linkedSignal<number | null, ExportPreviewLayout | null>({
    source: this.userPreferences.preferenceScope,
    computation: () => this.userPreferences.getExportLayout(),
  });
  /** Indica se um layout foi escolhido. */
  protected readonly hasSelectedLayout = computed<boolean>(() => this.previewLayout() !== null);

  /** Schema do checklist carregado no estado. */
  protected readonly schema = this.checklistState.schema;
  /** Respostas atuais do checklist. */
  protected readonly answers = this.checklistState.answers;
  /** Indica se o schema já foi carregado. */
  protected readonly hasSchema = computed<boolean>(() => this.schema() !== null);
  /** Indica se há sessão autenticada. */
  protected readonly isAuthenticated = this.auth.isAuthenticated;
  /** Indica se o servidor registra o checklist como concluído. */
  protected readonly isServerCompleted = this.autosave.isServerCompleted;
  /** Indica se há alterações ainda não salvas. */
  protected readonly hasUnsavedChanges = this.autosave.hasUnsavedChanges;
  /** Indica se o compartilhamento está ativo. */
  protected readonly isShareEnabled = this.autosave.isShareEnabled;
  /** Indica se os metadados do compartilhamento podem ser editados. */
  protected readonly canEditShareMetadata = this.autosave.canEditShareMetadata;
  /** Rótulo do link de compartilhamento. */
  protected readonly shareLabel = this.autosave.shareLabel;
  /** Data de expiração (UTC) do link de compartilhamento. */
  protected readonly shareExpiresAtUtc = this.autosave.shareExpiresAtUtc;
  /** Indica se o link compartilhado inclui o perfil. */
  protected readonly shareIncludeProfile = this.autosave.shareIncludeProfile;
  /** Indica se quem abrir o link compartilhado pode exportar ou imprimir. */
  protected readonly shareAllowPartnerExport = this.autosave.shareAllowPartnerExport;
  /** Incrementado quando a atualização de permissão falha, para restaurar o checkbox no painel. */
  protected readonly allowPartnerExportErrorNonce = signal<number>(0);
  /** Perfil do proprietário, quando carregado. */
  protected readonly ownerProfile = signal<UserProfileDto | null>(null);
  /** Indica se o proprietário possui perfil. */
  protected readonly hasProfile = computed<boolean>(() => this.ownerProfile() !== null);
  /** Indica se o perfil deve entrar nas exportações e no link compartilhado. */
  protected readonly includeProfileInExport = signal<boolean>(false);
  /** Indica se uma ação de compartilhamento está em andamento. */
  protected readonly isShareBusy = signal<boolean>(false);
  /** Indica que o perfil foi incluído na exportação, mas o link compartilhado ainda não o inclui. */
  protected readonly shareLinkPendingProfileSync = computed<boolean>(
    () =>
      this.hasProfile() &&
      this.isShareEnabled() &&
      !this.shareIncludeProfile() &&
      this.includeProfileInExport(),
  );
  /** Indica se o usuário já alterou manualmente a inclusão do perfil, o que impede o padrão automático. */
  private hasUserTouchedExportProfileToggle = false;

  /** Seção de perfil resolvida para exportação, ou `null` quando não incluída. */
  protected readonly exportProfileSection = computed<ResolvedProfileExportSection | null>(() => {
    if (!this.includeProfileInExport()) {
      return null;
    }
    const profile = this.ownerProfile();
    if (!profile) {
      return null;
    }
    this.i18n.currentLang();
    return buildProfileExportSection(profile, this.i18n);
  });

  /** URL pública do link compartilhado (com o layout), ou `null` sem compartilhamento ativo. */
  protected readonly shareUrl = computed<string | null>(() => {
    const token = this.autosave.shareToken();
    if (!token || !this.autosave.isShareEnabled()) {
      return null;
    }
    const layout = this.previewLayout();
    const base = `${window.location.origin}${APP_ROUTE_URLS.checklistShared}/${token}`;
    return layout ? `${base}?layout=${layout}` : base;
  });

  /** Indica se o navegador suporta o compartilhamento nativo. */
  protected readonly canNativeShare = computed<boolean>(() => this.detectMobileWebShareSupport());

  /** Data de geração formatada no idioma atual. */
  protected readonly generatedAtValue = computed<string>(() => {
    const date = this.generatedAtDate;
    const lang = this.i18n.currentLang();
    try {
      return new Intl.DateTimeFormat(lang, {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(date);
    } catch {
      return date.toISOString().slice(0, 16).replace('T', ' ');
    }
  });

  /** Escalas exibidas nos resultados (na Simplificada, sem o nível 0). */
  protected readonly resultsSchema = computed<ChecklistSchema | null>(() => {
    const activeSchema = this.schema();
    return activeSchema ? resolveResultsSchema(activeSchema) : null;
  });

  /** Respostas exibidas nos resultados (na Simplificada, a pulada é "Não respondido"). */
  protected readonly resultsAnswers = computed(() =>
    resolveResultsAnswers(this.schema(), this.answers()),
  );

  /** Textos resolvidos da pré-visualização, incluindo proprietário e perfil. */
  protected readonly previewTexts = computed<ResolvedPreviewTexts | null>(() => {
    const activeSchema = this.schema();
    if (!activeSchema) {
      return null;
    }
    return this.buildPreviewTextsWithOwner(activeSchema, this.generatedAtValue());
  });

  /** Carrega o perfil do proprietário quando há sessão e limpa o estado relacionado ao perfil ao sair. */
  constructor() {
    effect(() => {
      if (this.isAuthenticated()) {
        void this.refreshOwnerProfile();
      } else {
        this.ownerProfile.set(null);
        this.includeProfileInExport.set(false);
        this.hasUserTouchedExportProfileToggle = false;
      }
    });
  }

  /** Restaura o autosave, carrega o schema se necessário e garante o perfil público carregado. */
  ngOnInit(): void {
    void this.autosave.restoreFromAutosave();
    this.loadSchemaIfNeeded();
    void this.profileState.ensureLoadedAsync();
  }

  /** Traduz uma chave de UI. */
  protected t(key: string): string {
    return this.i18n.translateUi(key);
  }

  /** Texto de leitura em voz alta do cabeçalho. */
  protected speechForHeader(): string {
    return this.joinSpeech(this.t('exportTitle'), this.t('exportSubtitle'));
  }

  /** Texto de leitura em voz alta da etapa 1 (layout). */
  protected speechForStep1(): string {
    return this.joinSpeech(
      this.t('exportStep1Title'),
      this.t('exportStep1Hint'),
      this.t('exportLayoutModern'),
      this.t('exportLayoutModernDesc'),
      this.t('exportLayoutClassic'),
      this.t('exportLayoutClassicDesc'),
    );
  }

  /** Texto de leitura em voz alta da etapa 2 (exportação). */
  protected speechForStep2(): string {
    return this.joinSpeech(
      this.t('exportStep2Title'),
      this.t('downloadPng'),
      this.t('downloadPdf'),
      this.t('exportXlsx'),
      this.t('exportCsv'),
      this.t('printSummary'),
    );
  }

  /** Texto de leitura em voz alta da etapa 3 (backup). */
  protected speechForStep3(): string {
    return this.joinSpeech(
      this.t('exportStep3Title'),
      this.t('exportStep3Hint'),
      this.t('exportJson'),
    );
  }

  /** Texto de leitura em voz alta da etapa 4 (compartilhamento). */
  protected speechForStep4(): string {
    return this.joinSpeech(
      this.t('exportStep4Title'),
      this.t('exportStep4Hint'),
      this.t('shareRequiresAuthHint'),
    );
  }

  /** Texto de leitura em voz alta do aviso de layout não escolhido. */
  protected speechForPreviewEmpty(): string {
    return this.joinSpeech(this.t('exportSelectLayoutPrompt'));
  }

  /** Texto de leitura em voz alta do título da pré-visualização. */
  protected speechForPreviewHeading(): string {
    return this.joinSpeech(this.t('previewHeading'));
  }

  /** Recarrega o schema após uma falha. */
  protected retryLoadSchema(): void {
    this.loadSchemaIfNeeded(true);
  }

  /** Volta ao preenchimento (ou à seleção de modos, se ainda não for possível preencher). */
  protected onBackToChecklist(): void {
    if (this.checklistState.canEnterFillRoute()) {
      void this.router.navigate(APP_ROUTE_COMMANDS.checklistFill);
      return;
    }
    void this.router.navigate(APP_ROUTE_COMMANDS.checklist);
  }

  /** Atualiza e salva o layout de pré-visualização e registra a telemetria. */
  protected onPreviewLayoutChange(layout: ExportPreviewLayout): void {
    this.previewLayout.set(layout);
    this.userPreferences.saveExportLayout(layout);
    this.telemetry.trackEvent('export_layout_selected', { layout });
  }

  /** Altera a inclusão do perfil e sincroniza o link compartilhado ativo. */
  protected onToggleIncludeProfileInExport(checked: boolean): void {
    if (!this.hasProfile()) {
      this.includeProfileInExport.set(false);
      return;
    }
    this.hasUserTouchedExportProfileToggle = true;
    this.includeProfileInExport.set(checked);
    if (this.isShareEnabled() && this.shareIncludeProfile() !== checked) {
      this.onUpdateShareIncludeProfile(checked);
    }
  }

  /** Navega para a página de perfil. */
  protected onGoToProfile(): void {
    void this.router.navigate(APP_ROUTE_COMMANDS.profile);
  }

  /** Gera o link de compartilhamento e informa o resultado. */
  protected async onGenerateShare(payload?: ShareGeneratePayload): Promise<void> {
    const resolvedPayload = payload ?? {
      expiresPreset: 'none' as const,
      expiresAtUtc: null,
      includeProfile: false,
      allowPartnerExport: true,
    };
    const includeProfile = this.hasProfile() && this.includeProfileInExport();
    if (this.isShareBusy()) {
      return;
    }
    this.isShareBusy.set(true);
    try {
      const ok = await this.autosave.generateShareToken(false, {
        expiresPreset: resolvedPayload.expiresPreset,
        expiresAtUtc: resolvedPayload.expiresAtUtc,
        includeProfile,
        allowPartnerExport: resolvedPayload.allowPartnerExport,
      });
      if (ok) {
        this.feedbackHost.success(this.t('shareGenerateButton'), {
          actionLabel: this.t('notificationOkAction'),
          duration: 3000,
        });
      } else {
        this.feedbackHost.error(this.t('shareRequiresCompleteHint'), {
          actionLabel: this.t('notificationOkAction'),
          duration: 4000,
        });
      }
    } finally {
      this.isShareBusy.set(false);
    }
  }

  /** Salva rótulo e expiração do link compartilhado e informa o resultado. */
  protected async onSaveShareMetadata(payload: ShareMetadataSavePayload): Promise<void> {
    if (this.isShareBusy() || !this.canEditShareMetadata()) {
      return;
    }
    this.isShareBusy.set(true);
    try {
      const ok = await this.autosave.updateShareMetadata({
        label: payload.label,
        expiresPreset: payload.expiresPreset,
        expiresAtUtc: payload.expiresAtUtc,
      });
      if (ok) {
        this.feedbackHost.success(this.t('shareSaveMetadataSuccess'), {
          actionLabel: this.t('notificationOkAction'),
          duration: 3000,
        });
      } else {
        this.feedbackHost.error(this.t('shareSaveMetadataError'), {
          actionLabel: this.t('notificationOkAction'),
          duration: 4000,
        });
      }
    } finally {
      this.isShareBusy.set(false);
    }
  }

  /** Pede confirmação e regenera o link de compartilhamento, invalidando o anterior. */
  protected onRegenerateShare(payload?: ShareGeneratePayload): void {
    const resolvedPayload = payload ?? {
      expiresPreset: 'none' as const,
      expiresAtUtc: null,
      includeProfile: false,
      allowPartnerExport: this.shareAllowPartnerExport(),
    };
    this.feedbackHost
      .confirm({
        title: this.t('shareRegenerateConfirmTitle'),
        message: this.t('shareRegenerateConfirmMessage'),
        icon: 'fa-solid fa-rotate',
        confirmLabel: this.t('confirmYes'),
        cancelLabel: this.t('confirmNo'),
        danger: true,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        const includeProfile = this.hasProfile() && this.includeProfileInExport();
        void this.runShareAction(
          () =>
            this.autosave.generateShareToken(true, {
              expiresPreset: resolvedPayload.expiresPreset,
              expiresAtUtc: resolvedPayload.expiresAtUtc,
              includeProfile,
              allowPartnerExport: resolvedPayload.allowPartnerExport,
            }),
          this.t('shareRegenerateButton'),
          this.t('shareRequiresCompleteHint'),
        );
      });
  }

  /** Atualiza imediatamente no link ativo se quem abrir pode exportar ou imprimir. */
  protected async onUpdateShareAllowPartnerExport(allowPartnerExport: boolean): Promise<void> {
    if (this.isShareBusy()) {
      return;
    }
    this.isShareBusy.set(true);
    try {
      const ok = await this.autosave.generateShareToken(false, { allowPartnerExport });
      if (ok) {
        this.feedbackHost.success(
          allowPartnerExport
            ? this.t('sharePartnerExportAllowedBadge')
            : this.t('sharePartnerExportBlockedBadge'),
          {
            actionLabel: this.t('notificationOkAction'),
            duration: 3000,
          },
        );
      } else {
        this.allowPartnerExportErrorNonce.update((n) => n + 1);
        this.feedbackHost.error(this.t('sharePartnerExportUpdateError'), {
          actionLabel: this.t('notificationOkAction'),
          duration: 4000,
        });
      }
    } finally {
      this.isShareBusy.set(false);
    }
  }

  /** Atualiza no link compartilhado a inclusão do perfil. */
  protected onUpdateShareIncludeProfile(includeProfile: boolean): void {
    void this.runShareAction(
      () => this.autosave.generateShareToken(false, { includeProfile }),
      this.t('shareUpdateIncludeProfileButton'),
      this.t('exportIncludeProfileAbortNoProfile'),
    );
  }

  /** Pede confirmação e revoga o link de compartilhamento. */
  protected onRevokeShare(): void {
    this.feedbackHost
      .confirm({
        title: this.t('shareRevokeConfirmTitle'),
        message: this.t('shareRevokeConfirmMessage'),
        icon: 'fa-solid fa-link-slash',
        confirmLabel: this.t('confirmYes'),
        cancelLabel: this.t('confirmNo'),
        danger: true,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        void this.runShareAction(
          () => this.autosave.revokeShareToken(),
          this.t('shareRevokeButton'),
          this.t('exportError'),
        );
      });
  }

  /** Copia a URL compartilhada para a área de transferência e informa o resultado. */
  protected async onCopyShareUrl(): Promise<void> {
    const url = this.shareUrl();
    if (!url || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      this.feedbackHost.success(this.t('shareCopiedFeedback'), {
        actionLabel: this.t('notificationOkAction'),
        duration: 3000,
      });
    } catch {
      this.feedbackHost.error(this.t('exportError'), {
        actionLabel: this.t('notificationOkAction'),
        duration: 4000,
      });
    }
  }

  /** Registra a telemetria da abertura da pré-visualização pública. */
  protected onOpenSharePreview(): void {
    this.telemetry.trackEvent('share_preview_opened', {
      layout: this.previewLayout() ?? 'default',
    });
  }

  /** Abre o compartilhamento nativo; se indisponível ou falhar (exceto cancelamento), copia a URL. */
  protected async onNativeShare(): Promise<void> {
    const url = this.shareUrl();
    if (!url || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return;
    }

    try {
      await navigator.share({
        title: this.t('shareNativeTitle'),
        text: this.t('shareNativeText'),
        url,
      });
      this.telemetry.trackEvent('share_native_triggered', {
        layout: this.previewLayout() ?? 'default',
      });
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      await this.onCopyShareUrl();
    }
  }

  /** Detecta suporte à API Web Share. */
  private detectMobileWebShareSupport(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  }

  /** Salva as alterações pendentes antes de compartilhar. */
  protected async onSavePendingBeforeShare(): Promise<void> {
    const saved = await this.autosave.saveNow();
    // Com a conta ainda sendo consultada nada é enviado: sem o aviso, o botão pareceria não fazer nada.
    if (!saved && this.autosave.isRestoringRemote()) {
      this.feedbackHost.error(this.t('autosaveOnlineError'), {
        actionLabel: this.t('notificationOkAction'),
        duration: 4000,
      });
    }
  }

  /** Executa uma ação de compartilhamento com controle de ocupado e feedback de sucesso ou erro. */
  private async runShareAction(
    action: () => Promise<boolean>,
    successMessage: string,
    errorMessage: string,
  ): Promise<void> {
    if (this.isShareBusy()) {
      return;
    }
    this.isShareBusy.set(true);
    try {
      const ok = await action();
      if (ok) {
        this.feedbackHost.success(successMessage, {
          actionLabel: this.t('notificationOkAction'),
          duration: 3000,
        });
      } else {
        this.feedbackHost.error(errorMessage, {
          actionLabel: this.t('notificationOkAction'),
          duration: 4000,
        });
      }
    } finally {
      this.isShareBusy.set(false);
    }
  }

  /** Exporta a pré-visualização como PNG em tarefa de segundo plano. */
  protected async onExportPng(): Promise<void> {
    const captureElement = this.pngCaptureContainer()?.nativeElement;
    if (!captureElement || !this.hasSchema() || this.busyFormat() !== null) {
      return;
    }

    const isModern = this.previewLayout() === 'modern';
    this.busyFormat.set('png');
    const startedAt = Date.now();
    try {
      const profileReady = await this.ensureProfileReadyIfIncluded();
      if (!profileReady) {
        return;
      }
      await this.ensureOwnerReadyForExport();
      const baseFilename = this.buildExportFilename();
      const result = await this.backgroundWorker.runTrackedTask({
        kind: 'export_png',
        fileName: `${baseFilename}.${isModern ? 'jpg' : 'png'}`,
        initialStage: 'preparing',
        options: { progressMode: 'virtual' },
        // Sem entrega imediata não há conclusão a confirmar, e o overlay não pode cobrir o diálogo.
        shouldShowCompletion: (exportResult) => exportResult.success && !exportResult.delivery,
        run: () =>
          isModern
            ? this.pngExport.exportElementAsJpeg(captureElement, baseFilename)
            : this.pngExport.exportElementAsPng(captureElement, baseFilename),
      });
      this.notifyExportResult(result, Date.now() - startedAt);
    } finally {
      this.busyFormat.set(null);
    }
  }

  /** Exporta o checklist em PDF no layout escolhido. */
  protected async onExportPdf(): Promise<void> {
    if (this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('pdf');
    const startedAt = Date.now();
    try {
      const resolved = await this.resolveExportPayload();
      if (!resolved) {
        return;
      }
      const { schema: activeSchema, texts, layout } = resolved;
      const rows = this.checklistFlatten.flatten(activeSchema, this.resultsAnswers(), texts);
      const result = await this.pdfExport.exportPdf(
        activeSchema,
        rows,
        texts,
        this.buildExportFilename(),
        layout,
      );
      this.notifyExportResult(result, Date.now() - startedAt);
    } finally {
      this.busyFormat.set(null);
    }
  }

  /** Imprime a página usando o nome de exportação como título temporário. */
  protected async onPrint(): Promise<void> {
    if (!this.hasSchema() || !this.hasSelectedLayout() || this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('print');
    const startedAt = Date.now();
    const previousTitle = typeof document !== 'undefined' ? document.title : '';
    try {
      const profileReady = await this.ensureProfileReadyIfIncluded();
      if (!profileReady) {
        return;
      }
      await this.ensureOwnerReadyForExport();
      if (typeof document !== 'undefined') {
        document.title = this.buildExportFilename();
      }
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      }
      this.trackExportTelemetry('print', 'success', Date.now() - startedAt);
    } finally {
      if (typeof document !== 'undefined') {
        document.title = previousTitle;
      }
      this.busyFormat.set(null);
    }
  }

  /** Exporta o rascunho do checklist como arquivo JSON. */
  protected onExportJson(): void {
    if (!this.hasSchema() || this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('json');
    const startedAt = Date.now();
    try {
      const draft = this.checklistState.exportDraftSnapshot(this.i18n.currentLang());
      const result = this.jsonDraft.exportDraft(draft, this.buildDraftFilename());
      this.notifyExportResult(result, Date.now() - startedAt);
    } finally {
      this.busyFormat.set(null);
    }
  }

  /** Exporta o checklist em CSV em segundo plano. */
  protected async onExportCsv(): Promise<void> {
    if (this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('csv');
    const startedAt = Date.now();
    try {
      const resolved = await this.resolveExportPayload();
      if (!resolved) {
        return;
      }
      const { schema: activeSchema, texts, layout } = resolved;
      const rows = this.checklistFlatten.flatten(activeSchema, this.resultsAnswers(), texts);
      const result = await this.csvExport.exportCsvInBackground(rows, this.buildExportFilename(), {
        schema: activeSchema,
        texts,
        layout,
        labels: this.buildTabularExportLabels(layout),
      });
      this.notifyExportResult(result, Date.now() - startedAt);
    } finally {
      this.busyFormat.set(null);
    }
  }

  /** Exporta o checklist em XLSX no layout escolhido. */
  protected async onExportXlsx(): Promise<void> {
    if (this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('xlsx');
    const startedAt = Date.now();
    try {
      const resolved = await this.resolveExportPayload();
      if (!resolved) {
        return;
      }
      const { schema: activeSchema, texts, layout } = resolved;
      const rows = this.checklistFlatten.flatten(activeSchema, this.resultsAnswers(), texts);
      const result = await this.xlsxExport.exportXlsx(
        activeSchema,
        rows,
        texts,
        this.buildExportFilename(),
        layout,
        this.buildTabularExportLabels(layout),
      );
      this.notifyExportResult(result, Date.now() - startedAt);
    } finally {
      this.busyFormat.set(null);
    }
  }

  /**
   * Aguarda o nick do perfil e monta o payload enviado aos workers (PDF/CSV/XLSX).
   */
  private async resolveExportPayload(): Promise<{
    readonly schema: ChecklistSchema;
    readonly texts: ResolvedPreviewTexts;
    readonly layout: ExportPreviewLayout;
  } | null> {
    const profileReady = await this.ensureProfileReadyIfIncluded();
    if (!profileReady) {
      return null;
    }
    await this.ensureOwnerReadyForExport();
    const activeSchema = this.resultsSchema();
    if (!activeSchema) {
      return null;
    }
    const texts = this.buildPreviewTextsWithOwner(activeSchema, this.generatedAtValue());
    return {
      schema: activeSchema,
      texts,
      layout: this.previewLayout() ?? 'modern',
    };
  }

  /** Atualiza o perfil quando incluído na exportação; desativa a inclusão e avisa se não for possível. */
  private async ensureProfileReadyIfIncluded(): Promise<boolean> {
    if (!this.includeProfileInExport()) {
      return true;
    }
    if (!this.isAuthenticated()) {
      this.includeProfileInExport.set(false);
      return false;
    }

    const latest = await this.refreshOwnerProfile();
    if (!latest) {
      this.includeProfileInExport.set(false);
      this.feedbackHost.error(this.t('exportIncludeProfileAbortNoProfile'), {
        actionLabel: this.t('notificationOkAction'),
        duration: 4500,
      });
      return false;
    }

    return true;
  }

  /** Recarrega o perfil do proprietário e aplica o padrão de inclusão, se o usuário ainda não decidiu. */
  private async refreshOwnerProfile(): Promise<UserProfileDto | null> {
    const session = this.auth.sessionVersion;
    try {
      const profile = await firstValueFrom(this.profileApi.getProfile().pipe(take(1)));
      // Perfil pedido por uma sessão encerrada não pode aparecer para a seguinte.
      if (session !== this.auth.sessionVersion) {
        return null;
      }
      this.ownerProfile.set(profile);
      if (!this.hasUserTouchedExportProfileToggle) {
        this.includeProfileInExport.set(
          profile
            ? Boolean(profile.includeProfileInShareByDefault) ||
                (this.isShareEnabled() && this.shareIncludeProfile())
            : false,
        );
      }
      return profile;
    } catch {
      this.ownerProfile.set(null);
      return null;
    }
  }

  /** Garante o perfil público carregado antes de exportar. */
  private async ensureOwnerReadyForExport(): Promise<void> {
    await this.profileState.ensureLoadedAsync();
  }

  /** Monta os textos da pré-visualização com o proprietário e a seção de perfil. */
  private buildPreviewTextsWithOwner(
    activeSchema: ChecklistSchema,
    generatedAtValue: string,
  ): ResolvedPreviewTexts {
    const owner = this.auth.isAuthenticated() ? this.profileState.publicDisplayName().trim() : '';
    const baseTexts = this.i18n.buildResolvedPreviewTexts(activeSchema, generatedAtValue, {
      owner: owner.length > 0 ? owner : null,
    });
    const profileSection = this.exportProfileSection();
    return profileSection ? { ...baseTexts, profileSection } : baseTexts;
  }

  /** Monta os rótulos usados nas exportações tabulares (CSV e XLSX). */
  private buildTabularExportLabels(selectedLayout: ExportPreviewLayout) {
    return {
      itemHeader: this.t('itemHeader'),
      valueHeader: this.t('valueHeader'),
      legendTitle: this.t('legendTitle'),
      layoutLabel:
        selectedLayout === 'classic' ? this.t('exportLayoutClassic') : this.t('exportLayoutModern'),
    };
  }

  /** Gera o nome-base do arquivo de exportação com layout e data. */
  private buildExportFilename(): string {
    const mode = this.previewLayout() ?? 'modern';
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `kink-consent-checklist-${mode}-${dateStamp}`;
  }

  /** Gera o nome do arquivo de rascunho JSON com a data. */
  private buildDraftFilename(): string {
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `kink-consent-draft-${dateStamp}`;
  }

  /** Carrega o schema quando ausente ou quando o recarregamento é forçado. */
  private loadSchemaIfNeeded(forceReload = false): void {
    if (!forceReload && this.checklistState.schema() !== null) {
      return;
    }

    this.isLoadingSchema.set(true);
    this.loadError.set(false);

    this.checklistCatalog
      .load(buildCatalogRequestForVersion(this.catalogRequest, this.checklistState.versionType()))
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (loadedSchema) => {
          this.checklistState.initializeSchema(loadedSchema);
          this.isLoadingSchema.set(false);
        },
        error: () => {
          this.isLoadingSchema.set(false);
          this.loadError.set(true);
        },
      });
  }

  /** Registra a telemetria da exportação e exibe o feedback de sucesso ou erro. */
  private notifyExportResult(result: ExportResult, durationMs: number): void {
    // A duração chega calculada: a espera pelo compartilhamento ou pelo diálogo não entra na métrica.
    onExportSettled(result, (status) => {
      if (status === 'cancelled') {
        this.trackExportTelemetry(result.format, 'cancelled', durationMs);
        return;
      }
      const delivered = status === 'delivered';
      this.trackExportTelemetry(result.format, delivered ? 'success' : 'error', durationMs);

      if (delivered) {
        this.feedbackHost.success(`${result.filename} — ${this.t('exportSuccess')}`, {
          actionLabel: this.t('notificationOkAction'),
          duration: 4000,
        });
        return;
      }

      const errorText = resolveExportErrorText(result, status, (key) => this.t(key));
      this.feedbackHost.error(`${result.filename} — ${errorText}`, {
        actionLabel: this.t('notificationOkAction'),
        duration: status === 'unsupported' ? 9000 : 5000,
      });
    });
  }

  /** Registra o evento de exportação e as métricas de duração e de conclusão. */
  private trackExportTelemetry(
    format: ExportFormat,
    status: 'success' | 'error' | 'cancelled',
    durationMs: number,
  ): void {
    const layout = this.previewLayout() ?? 'modern';
    this.telemetry.trackEvent('export_completed', { format, layout, status });
    this.telemetry.trackMetric({
      name: 'export_duration_ms',
      average: durationMs,
      properties: { format, status },
    });
    this.telemetry.trackMetric({
      name: 'checklist_completion_percent',
      average: this.checklistState.progressPercentage(),
      properties: { format },
    });
  }

  /** Junta os trechos não vazios em uma única frase para leitura em voz alta. */
  private joinSpeech(...parts: Array<string | null | undefined>): string {
    return parts
      .map((part) => part?.replace(/\s+/g, ' ').trim() ?? '')
      .filter((part) => part.length > 0)
      .join('. ');
  }
}
