import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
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
import { SCHEMA_REPOSITORY_TOKEN } from '../../../../core/repositories';
import { APP_ROUTE_COMMANDS, APP_ROUTE_URLS } from '../../../../core/routes';
import {
  AuthService,
  BackgroundTaskWorkerService,
  ChecklistAutosaveService,
  ChecklistStateService,
  DraftImportWorkerService,
  I18nService,
  ProfileApiService,
  TelemetryService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import {
  ExportPreviewLayout,
  FullGridPreviewComponent,
  ProfileInterestsPreviewComponent,
  ReadAloudButtonComponent,
} from '../../../../shared/components';
import { ExportActionsToolbarComponent } from '../../components/export-actions-toolbar';
import { ExportBackupRestoreComponent } from '../../components/export-backup-restore';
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
import { buildProfileExportSection } from '../../utils';

/**
 * Smart container page for reviewing the completed checklist and exporting/restoring locally.
 */
@Component({
  selector: 'app-export-page',
  imports: [
    MatButtonModule,
    MatProgressSpinnerModule,
    ExportActionsToolbarComponent,
    ExportBackupRestoreComponent,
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
  private readonly draftImportWorker = inject(DraftImportWorkerService);
  private readonly backgroundWorker = inject(BackgroundTaskWorkerService);
  private readonly i18n = inject(I18nService);
  private readonly schemaRepository = inject(SCHEMA_REPOSITORY_TOKEN);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly checklistFlatten = inject(ChecklistFlattenService);
  private readonly pngExport = inject(PngExportService);
  private readonly pdfExport = inject(PdfExportService);
  private readonly jsonDraft = inject(JsonDraftService);
  private readonly csvExport = inject(CsvExportService);
  private readonly xlsxExport = inject(XlsxExportService);

  private readonly pngCaptureContainer = viewChild<ElementRef<HTMLElement>>('pngCaptureContainer');
  private readonly generatedAtDate = signal<Date>(new Date());

  protected readonly isLoadingSchema = signal<boolean>(false);
  protected readonly loadError = signal<boolean>(false);
  protected readonly busyFormat = signal<ExportFormat | null>(null);
  protected readonly previewLayout = signal<ExportPreviewLayout | null>(null);
  protected readonly hasSelectedLayout = computed<boolean>(() => this.previewLayout() !== null);

  protected readonly schema = this.checklistState.schema;
  protected readonly answers = this.checklistState.answers;
  protected readonly hasSchema = computed<boolean>(() => this.schema() !== null);
  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly isServerCompleted = this.autosave.isServerCompleted;
  protected readonly hasUnsavedChanges = this.autosave.hasUnsavedChanges;
  protected readonly isShareEnabled = this.autosave.isShareEnabled;
  protected readonly canEditShareMetadata = this.autosave.canEditShareMetadata;
  protected readonly shareLabel = this.autosave.shareLabel;
  protected readonly shareExpiresAtUtc = this.autosave.shareExpiresAtUtc;
  protected readonly shareIncludeProfile = this.autosave.shareIncludeProfile;
  protected readonly ownerProfile = signal<UserProfileDto | null>(null);
  protected readonly hasProfile = computed<boolean>(() => this.ownerProfile() !== null);
  protected readonly includeProfileInExport = signal<boolean>(false);
  protected readonly isShareBusy = signal<boolean>(false);
  protected readonly shareLinkPendingProfileSync = computed<boolean>(
    () =>
      this.hasProfile() &&
      this.isShareEnabled() &&
      !this.shareIncludeProfile() &&
      this.includeProfileInExport(),
  );
  private hasUserTouchedExportProfileToggle = false;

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

  protected readonly shareUrl = computed<string | null>(() => {
    const token = this.autosave.shareToken();
    if (!token || !this.autosave.isShareEnabled()) {
      return null;
    }
    const layout = this.previewLayout();
    const base = `${window.location.origin}${APP_ROUTE_URLS.checklistShared}/${token}`;
    return layout ? `${base}?layout=${layout}` : base;
  });

  protected readonly canNativeShare = computed<boolean>(() => this.detectMobileWebShareSupport());

  protected readonly generatedAtValue = computed<string>(() => {
    const date = this.generatedAtDate();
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

  protected readonly previewTexts = computed<ResolvedPreviewTexts | null>(() => {
    const activeSchema = this.schema();
    if (!activeSchema) {
      return null;
    }
    return this.buildPreviewTextsWithOwner(activeSchema, this.generatedAtValue());
  });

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

  ngOnInit(): void {
    void this.autosave.restoreFromAutosave();
    this.loadSchemaIfNeeded();
    void this.profileState.ensureLoadedAsync();
  }

  protected t(key: string): string {
    return this.i18n.translateUi(key);
  }

  protected speechForHeader(): string {
    return this.joinSpeech(this.t('exportTitle'), this.t('exportSubtitle'));
  }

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

  protected speechForStep3(): string {
    return this.joinSpeech(
      this.t('exportStep3Title'),
      this.t('exportStep3Hint'),
      this.t('exportJson'),
      this.t('importJson'),
    );
  }

  protected speechForStep4(): string {
    return this.joinSpeech(
      this.t('exportStep4Title'),
      this.t('exportStep4Hint'),
      this.t('shareRequiresAuthHint'),
    );
  }

  protected speechForPreviewEmpty(): string {
    return this.joinSpeech(this.t('exportSelectLayoutPrompt'));
  }

  protected speechForPreviewHeading(): string {
    return this.joinSpeech(this.t('previewHeading'));
  }

  protected retryLoadSchema(): void {
    this.loadSchemaIfNeeded(true);
  }

  protected onBackToChecklist(): void {
    if (this.checklistState.canEnterFillRoute()) {
      void this.router.navigate(APP_ROUTE_COMMANDS.checklistFill);
      return;
    }
    void this.router.navigate(APP_ROUTE_COMMANDS.checklist);
  }

  protected onPreviewLayoutChange(layout: ExportPreviewLayout): void {
    this.previewLayout.set(layout);
    this.telemetry.trackEvent('export_layout_selected', { layout });
  }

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

  protected onGoToProfile(): void {
    void this.router.navigate(APP_ROUTE_COMMANDS.profile);
  }

  protected async onGenerateShare(payload?: ShareGeneratePayload): Promise<void> {
    const resolvedPayload = payload ?? {
      expiresPreset: 'none' as const,
      expiresAtUtc: null,
      includeProfile: false,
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

  protected onRegenerateShare(payload?: ShareGeneratePayload): void {
    const resolvedPayload = payload ?? {
      expiresPreset: 'none' as const,
      expiresAtUtc: null,
      includeProfile: false,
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
            }),
          this.t('shareRegenerateButton'),
          this.t('shareRequiresCompleteHint'),
        );
      });
  }

  protected onUpdateShareIncludeProfile(includeProfile: boolean): void {
    void this.runShareAction(
      () => this.autosave.generateShareToken(false, { includeProfile }),
      this.t('shareUpdateIncludeProfileButton'),
      this.t('exportIncludeProfileAbortNoProfile'),
    );
  }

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

  protected onOpenSharePreview(): void {
    this.telemetry.trackEvent('share_preview_opened', {
      layout: this.previewLayout() ?? 'default',
    });
  }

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

  private detectMobileWebShareSupport(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  }

  protected async onSavePendingBeforeShare(): Promise<void> {
    await this.autosave.saveNow();
  }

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

  protected async onExportPng(): Promise<void> {
    const captureElement = this.pngCaptureContainer()?.nativeElement;
    if (!captureElement || !this.hasSchema() || this.busyFormat() !== null) {
      return;
    }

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
        fileName: `${baseFilename}.png`,
        initialStage: 'preparing',
        options: { progressMode: 'virtual' },
        shouldShowCompletion: (exportResult) => exportResult.success,
        run: () => this.pngExport.exportElementAsPng(captureElement, baseFilename),
      });
      this.notifyExportResult(result, Date.now() - startedAt);
    } finally {
      this.busyFormat.set(null);
    }
  }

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
      const rows = this.checklistFlatten.flatten(activeSchema, this.answers(), texts);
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

  protected async onImportJsonFile(file: File): Promise<void> {
    const activeSchema = this.schema();
    if (!activeSchema || this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('json');
    try {
      const outcome = await this.draftImportWorker.importDraftFile(
        file,
        activeSchema.schemaVersion,
      );
      const validation = outcome.validation;

      if (validation.valid && validation.draft) {
        this.checklistState.importDraft(validation.draft);
        void this.autosave.saveNow();
        this.generatedAtDate.set(new Date());
        this.telemetry.trackEvent('checklist_json_imported', {
          source: 'export_page',
          status: 'success',
          processed_in_worker: String(outcome.processedInWorker),
        });
        this.feedbackHost.success(`${this.t('importJson')} — ${this.t('importSuccess')}`, {
          actionLabel: this.t('notificationOkAction'),
          duration: 4000,
        });
        return;
      }

      const isIncompatibleVersion = validation.errors.some((error) =>
        error.toLowerCase().includes('incompatible'),
      );
      this.telemetry.trackEvent('checklist_json_imported', {
        source: 'export_page',
        status: 'error',
        processed_in_worker: String(outcome.processedInWorker),
      });
      this.feedbackHost.error(
        `${this.t('importJson')} — ${
          isIncompatibleVersion
            ? this.t('importErrorIncompatibleVersion')
            : this.t('importErrorInvalidJson')
        }`,
        {
          actionLabel: this.t('notificationOkAction'),
          duration: 5000,
        },
      );
    } catch {
      this.feedbackHost.error(`${this.t('importJson')} — ${this.t('importErrorInvalidJson')}`, {
        actionLabel: this.t('notificationOkAction'),
        duration: 5000,
      });
    } finally {
      this.busyFormat.set(null);
    }
  }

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
      const rows = this.checklistFlatten.flatten(activeSchema, this.answers(), texts);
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
      const rows = this.checklistFlatten.flatten(activeSchema, this.answers(), texts);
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
    const activeSchema = this.schema();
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

  private async refreshOwnerProfile(): Promise<UserProfileDto | null> {
    try {
      const profile = await firstValueFrom(this.profileApi.getProfile().pipe(take(1)));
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

  private async ensureOwnerReadyForExport(): Promise<void> {
    await this.profileState.ensureLoadedAsync();
  }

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

  private buildTabularExportLabels(selectedLayout: ExportPreviewLayout) {
    return {
      itemHeader: this.t('itemHeader'),
      valueHeader: this.t('valueHeader'),
      legendTitle: this.t('legendTitle'),
      layoutLabel:
        selectedLayout === 'classic' ? this.t('exportLayoutClassic') : this.t('exportLayoutModern'),
    };
  }

  private buildExportFilename(): string {
    const mode = this.previewLayout() ?? 'modern';
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `kink-consent-checklist-${mode}-${dateStamp}`;
  }

  private buildDraftFilename(): string {
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `kink-consent-draft-${dateStamp}`;
  }

  private loadSchemaIfNeeded(forceReload = false): void {
    if (!forceReload && this.checklistState.schema() !== null) {
      return;
    }

    this.isLoadingSchema.set(true);
    this.loadError.set(false);

    this.schemaRepository
      .getChecklistSchema()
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

  private notifyExportResult(result: ExportResult, durationMs: number): void {
    this.trackExportTelemetry(result.format, result.success ? 'success' : 'error', durationMs);

    if (result.success) {
      this.feedbackHost.success(`${result.filename} — ${this.t('exportSuccess')}`, {
        actionLabel: this.t('notificationOkAction'),
        duration: 4000,
      });
      return;
    }

    this.feedbackHost.error(
      `${result.filename} — ${result.errorMessage || this.t('exportError')}`,
      {
        actionLabel: this.t('notificationOkAction'),
        duration: 5000,
      },
    );
  }

  private trackExportTelemetry(
    format: ExportFormat,
    status: 'success' | 'error',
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

  private joinSpeech(...parts: Array<string | null | undefined>): string {
    return parts
      .map((part) => part?.replace(/\s+/g, ' ').trim() ?? '')
      .filter((part) => part.length > 0)
      .join('. ');
  }
}
