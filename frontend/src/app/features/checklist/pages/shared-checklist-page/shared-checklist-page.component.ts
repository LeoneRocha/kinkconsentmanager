import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, forkJoin, of, take } from 'rxjs';
import {
  ChecklistSchema,
  ExportFormat,
  ExportResult,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ResolvedProfileExportSection,
  SharedChecklistPublicDto,
} from '../../../../core/models';
import { SCHEMA_REPOSITORY_TOKEN } from '../../../../core/repositories';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES } from '../../../../core/routes';
import {
  BackgroundTaskWorkerService,
  I18nService,
  SharedChecklistApiService,
  TelemetryService,
  UiFeedbackHostService,
} from '../../../../core/services';
import {
  ExportPreviewLayout,
  FullGridPreviewComponent,
  ProfileInterestsPreviewComponent,
} from '../../../../shared/components';
import { ExportActionsToolbarComponent } from '../../../export/components/export-actions-toolbar';
import { buildProfileExportSection } from '../../../export/utils';
import {
  ChecklistFlattenService,
  CsvExportService,
  PdfExportService,
  PngExportService,
  XlsxExportService,
} from '../../../export/services';

type SharedPageStatus = 'loading' | 'ready' | 'not_found' | 'error';

const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Public read-only page for shared checklists with modern/classic preview and export actions.
 */
@Component({
  selector: 'app-shared-checklist-page',
  imports: [
    MatButtonModule,
    MatProgressSpinnerModule,
    ExportActionsToolbarComponent,
    FullGridPreviewComponent,
    ProfileInterestsPreviewComponent,
  ],
  templateUrl: './shared-checklist-page.component.html',
  styleUrl: './shared-checklist-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SharedChecklistPageComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly meta = inject(Meta);
  private readonly sharedApi = inject(SharedChecklistApiService);
  private readonly schemaRepository = inject(SCHEMA_REPOSITORY_TOKEN);
  private readonly i18n = inject(I18nService);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly telemetry = inject(TelemetryService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly backgroundWorker = inject(BackgroundTaskWorkerService);
  private readonly checklistFlatten = inject(ChecklistFlattenService);
  private readonly pngExport = inject(PngExportService);
  private readonly pdfExport = inject(PdfExportService);
  private readonly csvExport = inject(CsvExportService);
  private readonly xlsxExport = inject(XlsxExportService);

  private readonly pngCaptureContainer = viewChild<ElementRef<HTMLElement>>('pngCaptureContainer');
  private readonly generatedAtDate = signal<Date>(new Date());

  protected readonly status = signal<SharedPageStatus>('loading');
  protected readonly schema = signal<ChecklistSchema | null>(null);
  protected readonly answers = signal<Readonly<Record<string, ItemResponseValue>>>({});
  protected readonly sharedMeta = signal<SharedChecklistPublicDto | null>(null);
  protected readonly busyFormat = signal<ExportFormat | null>(null);
  protected readonly selectedLayout = signal<ExportPreviewLayout>('modern');
  protected readonly styleStepExpanded = signal(false);
  protected readonly exportStepExpanded = signal(false);

  protected readonly hasSchema = computed<boolean>(() => this.schema() !== null);
  protected readonly exportReady = computed<boolean>(() => this.status() === 'ready');

  protected readonly owner = computed<string>(() => (this.sharedMeta()?.owner ?? '').trim());

  protected readonly sharedProfileSection = computed<ResolvedProfileExportSection | null>(() => {
    const profile = this.sharedMeta()?.profile;
    if (!profile) {
      return null;
    }
    this.i18n.currentLang();
    return buildProfileExportSection(profile, this.i18n);
  });

  protected readonly styleStepToggleLabel = computed<string>(() =>
    this.styleStepExpanded() ? this.t('headerHide') : this.t('headerShow'),
  );

  protected readonly exportStepToggleLabel = computed<string>(() =>
    this.exportStepExpanded() ? this.t('headerHide') : this.t('headerShow'),
  );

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

  protected readonly expiresAtDisplay = computed<string | null>(() => {
    const raw = this.sharedMeta()?.expiresAtUtc;
    if (!raw) {
      return null;
    }

    const expiresDate = new Date(raw);
    if (Number.isNaN(expiresDate.getTime())) {
      return null;
    }

    const lang = this.i18n.currentLang();
    let formattedDate: string;
    try {
      formattedDate = new Intl.DateTimeFormat(lang, {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(expiresDate);
    } catch {
      formattedDate = expiresDate.toISOString().slice(0, 16).replace('T', ' ');
    }

    const diffMs = Math.max(0, expiresDate.getTime() - Date.now());
    const totalHours = Math.floor(diffMs / 3_600_000);
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    const countdown = this.i18n.translateUi('sharedExpiresCountdown', { days, hours });

    return `${formattedDate} ${countdown}`;
  });

  protected readonly previewTexts = computed<ResolvedPreviewTexts | null>(() => {
    const activeSchema = this.schema();
    if (!activeSchema) {
      return null;
    }
    const baseTexts = this.i18n.buildResolvedPreviewTexts(activeSchema, this.generatedAtValue(), {
      owner: this.owner() || null,
    });
    const profileSection = this.sharedProfileSection();
    return profileSection ? { ...baseTexts, profileSection } : baseTexts;
  });

  private currentToken = '';
  private previousRobotsContent: string | null = null;
  private hadRobotsTag = false;
  private previousReferrerContent: string | null = null;
  private hadReferrerTag = false;

  ngOnInit(): void {
    this.applyPrivacyMetaTags();

    if (typeof document !== 'undefined') {
      document.title = APP_ROUTE_TITLES.checklistShared;
    }

    const initialLayout = this.route.snapshot.queryParamMap.get('layout');
    if (initialLayout === 'classic' || initialLayout === 'modern') {
      this.selectedLayout.set(initialLayout);
    }

    if (this.route.paramMap) {
      this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
        this.currentToken = params.get('token')?.trim() ?? '';
        this.loadSharedChecklist(this.currentToken);
      });
      return;
    }

    this.currentToken = this.route.snapshot.paramMap.get('token')?.trim() ?? '';
    this.loadSharedChecklist(this.currentToken);
  }

  ngOnDestroy(): void {
    this.restorePrivacyMetaTags();
  }

  protected t(key: string): string {
    return this.i18n.translateUi(key);
  }

  protected onRetry(): void {
    this.loadSharedChecklist(this.currentToken);
  }

  protected onCreateOwnChecklist(): void {
    void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
  }

  protected onPreviewLayoutChange(layout: ExportPreviewLayout): void {
    this.selectedLayout.set(layout);
  }

  protected toggleStyleStep(): void {
    this.styleStepExpanded.update((open) => !open);
  }

  protected toggleExportStep(): void {
    this.exportStepExpanded.update((open) => !open);
  }

  protected async onExportPng(): Promise<void> {
    const captureElement = this.pngCaptureContainer()?.nativeElement;
    if (!captureElement || !this.hasSchema() || this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('png');
    try {
      const baseFilename = this.buildExportFilename();
      const result = await this.backgroundWorker.runTrackedTask({
        kind: 'export_png',
        fileName: `${baseFilename}.png`,
        initialStage: 'preparing',
        options: { progressMode: 'virtual' },
        shouldShowCompletion: (exportResult) => exportResult.success,
        run: () => this.pngExport.exportElementAsPng(captureElement, baseFilename),
      });
      this.notifyExportResult(result);
    } finally {
      this.busyFormat.set(null);
    }
  }

  protected async onExportPdf(): Promise<void> {
    const activeSchema = this.schema();
    const texts = this.previewTexts();
    if (!activeSchema || !texts || this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('pdf');
    try {
      const rows = this.checklistFlatten.flatten(activeSchema, this.answers(), texts);
      const result = await this.pdfExport.exportPdf(
        activeSchema,
        rows,
        texts,
        this.buildExportFilename(),
        this.selectedLayout(),
      );
      this.notifyExportResult(result);
    } finally {
      this.busyFormat.set(null);
    }
  }

  protected onPrint(): void {
    if (!this.hasSchema() || this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('print');
    const previousTitle = typeof document !== 'undefined' ? document.title : '';
    try {
      if (typeof document !== 'undefined') {
        document.title = this.buildExportFilename();
      }
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      }
    } finally {
      if (typeof document !== 'undefined') {
        document.title = previousTitle;
      }
      this.busyFormat.set(null);
    }
  }

  protected async onExportCsv(): Promise<void> {
    const activeSchema = this.schema();
    const texts = this.previewTexts();
    if (!activeSchema || !texts || this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('csv');
    try {
      const rows = this.checklistFlatten.flatten(activeSchema, this.answers(), texts);
      const selectedLayout = this.selectedLayout();
      const result = await this.csvExport.exportCsvInBackground(rows, this.buildExportFilename(), {
        schema: activeSchema,
        texts,
        layout: selectedLayout,
        labels: this.buildTabularExportLabels(selectedLayout),
      });
      this.notifyExportResult(result);
    } finally {
      this.busyFormat.set(null);
    }
  }

  protected async onExportXlsx(): Promise<void> {
    const activeSchema = this.schema();
    const texts = this.previewTexts();
    if (!activeSchema || !texts || this.busyFormat() !== null) {
      return;
    }

    this.busyFormat.set('xlsx');
    try {
      const rows = this.checklistFlatten.flatten(activeSchema, this.answers(), texts);
      const selectedLayout = this.selectedLayout();
      const result = await this.xlsxExport.exportXlsx(
        activeSchema,
        rows,
        texts,
        this.buildExportFilename(),
        selectedLayout,
        this.buildTabularExportLabels(selectedLayout),
      );
      this.notifyExportResult(result);
    } finally {
      this.busyFormat.set(null);
    }
  }

  private loadSharedChecklist(token: string): void {
    if (!GUID_REGEX.test(token)) {
      this.status.set('not_found');
      return;
    }

    this.status.set('loading');

    forkJoin({
      schema: this.schemaRepository.getChecklistSchema(),
      shared: this.sharedApi.getSharedChecklist(token).pipe(
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            return of(null);
          }
          throw error;
        }),
      ),
    })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ schema, shared }) => {
          this.schema.set(schema);
          if (!shared) {
            this.status.set('not_found');
            return;
          }

          const parsed = this.parseAnswersJson(shared.answersJson);
          this.answers.set(parsed);
          this.sharedMeta.set(shared);
          if (shared.completedAtUtc) {
            const completed = new Date(shared.completedAtUtc);
            if (!Number.isNaN(completed.getTime())) {
              this.generatedAtDate.set(completed);
            }
          }
          this.status.set('ready');
        },
        error: () => {
          this.status.set('error');
        },
      });
  }

  private applyPrivacyMetaTags(): void {
    const robotsTag = this.meta.getTag('name="robots"');
    this.hadRobotsTag = robotsTag !== null;
    this.previousRobotsContent = robotsTag?.getAttribute('content') ?? null;
    this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });

    const referrerTag = this.meta.getTag('name="referrer"');
    this.hadReferrerTag = referrerTag !== null;
    this.previousReferrerContent = referrerTag?.getAttribute('content') ?? null;
    this.meta.updateTag({ name: 'referrer', content: 'no-referrer' });
  }

  private restorePrivacyMetaTags(): void {
    if (this.hadRobotsTag && this.previousRobotsContent !== null) {
      this.meta.updateTag({ name: 'robots', content: this.previousRobotsContent });
    } else {
      this.meta.removeTag('name="robots"');
    }

    if (this.hadReferrerTag && this.previousReferrerContent !== null) {
      this.meta.updateTag({ name: 'referrer', content: this.previousReferrerContent });
    } else {
      this.meta.removeTag('name="referrer"');
    }
  }

  private parseAnswersJson(rawJson: string): Readonly<Record<string, ItemResponseValue>> {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, ItemResponseValue>;
    } catch {
      return {};
    }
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
    const mode = this.selectedLayout();
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `kink-consent-shared-${mode}-${dateStamp}`;
  }

  private notifyExportResult(result: ExportResult): void {
    this.telemetry.trackEvent('export_completed', {
      format: result.format,
      layout: this.selectedLayout(),
      status: result.success ? 'success' : 'error',
      source: 'shared_page',
    });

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
}
