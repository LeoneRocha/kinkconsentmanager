import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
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
import { catchError, map, of, switchMap, take } from 'rxjs';
import {
  ChecklistSchema,
  ExportFormat,
  ExportResult,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ResolvedProfileExportSection,
  SharedChecklistPublicDto,
} from '../../../../core/models';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../../../../core/repositories';
import { buildCatalogRequestForVersion } from '../../../../core/utils/checklist-version.helper';
import { APP_ROUTE_COMMANDS, APP_ROUTE_TITLES } from '../../../../core/routes';
import {
  BackgroundTaskWorkerService,
  I18nService,
  SharedChecklistApiService,
  TelemetryService,
  UiFeedbackHostService,
  ChecklistAnswersPayloadService,
  ChecklistCatalogService,
} from '../../../../core/services';
import {
  ExportPreviewLayout,
  FullGridPreviewComponent,
  ProfileInterestsPreviewComponent,
} from '../../../../shared/components';
import { ContentProtectionDirective } from '../../../../shared/directives';
import { ExportActionsToolbarComponent } from '../../../export/components/export-actions-toolbar';
import {
  buildProfileExportSection,
  onExportSettled,
  resolveExportErrorText,
} from '../../../export/utils';
import {
  ChecklistFlattenService,
  CsvExportService,
  PdfExportService,
  PngExportService,
  XlsxExportService,
} from '../../../export/services';

/** Estados da página pública: carregando, pronta, link inexistente ou erro. */
type SharedPageStatus = 'loading' | 'ready' | 'not_found' | 'error';

/** Valida o formato GUID do token de compartilhamento antes de consultar a API. */
const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Página pública somente leitura de checklists compartilhados, com pré-visualização moderna ou clássica e ações de exportação. */
@Component({
  selector: 'app-shared-checklist-page',
  imports: [
    MatButtonModule,
    MatProgressSpinnerModule,
    ExportActionsToolbarComponent,
    FullGridPreviewComponent,
    ProfileInterestsPreviewComponent,
    ContentProtectionDirective,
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
  private readonly checklistCatalog = inject(ChecklistCatalogService);
  private readonly answersPayload = inject(ChecklistAnswersPayloadService);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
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

  /** Contêiner capturado na exportação em PNG. */
  private readonly pngCaptureContainer = viewChild<ElementRef<HTMLElement>>('pngCaptureContainer');
  /** Data de geração exibida na pré-visualização (conclusão do checklist, quando informada). */
  private readonly generatedAtDate = signal<Date>(new Date());

  /** Estado atual de carregamento da página. */
  protected readonly status = signal<SharedPageStatus>('loading');
  /** Schema do checklist carregado. */
  protected readonly schema = signal<ChecklistSchema | null>(null);
  /** Respostas do checklist compartilhado. */
  protected readonly answers = signal<Readonly<Record<string, ItemResponseValue>>>({});
  /** Metadados públicos do compartilhamento (proprietário, perfil e expiração). */
  protected readonly sharedMeta = signal<SharedChecklistPublicDto | null>(null);
  /** Formato de exportação em andamento, ou `null` quando ocioso. */
  protected readonly busyFormat = signal<ExportFormat | null>(null);
  /** Layout de pré-visualização e exportação selecionado. */
  protected readonly selectedLayout = signal<ExportPreviewLayout>('modern');
  /** Indica se a etapa de escolha de estilo está expandida. */
  protected readonly styleStepExpanded = signal(false);
  /** Indica se a etapa de exportação está expandida. */
  protected readonly exportStepExpanded = signal(false);

  /** Indica se o schema já foi carregado. */
  protected readonly hasSchema = computed<boolean>(() => this.schema() !== null);
  /** Indica se a página está pronta para exportar. */
  protected readonly exportReady = computed<boolean>(() => this.status() === 'ready');
  /** Indica se quem compartilhou desligou exportação, impressão e cópia neste link. */
  protected readonly partnerExportBlocked = computed<boolean>(
    () => this.sharedMeta()?.allowPartnerExport === false,
  );
  /** Título exibido na etapa de escolha de estilo (sem numeração quando só leitura). */
  protected readonly styleStepTitle = computed<string>(() =>
    this.partnerExportBlocked()
      ? this.t('sharedStyleStepTitleReadOnly')
      : this.t('exportStep1Title'),
  );
  /** Rótulo de acessibilidade do grupo de escolha de estilo. */
  protected readonly styleStepGroupAriaLabel = computed<string>(() =>
    this.partnerExportBlocked()
      ? this.t('sharedStyleStepTitleReadOnly')
      : this.t('exportStep1Hint'),
  );
  /** Subtítulo da página, trocado apenas após os dados chegarem com bloqueio ativo. */
  protected readonly pageSubtitle = computed<string>(() =>
    this.status() === 'ready' && this.partnerExportBlocked()
      ? this.t('sharedPageSubtitleReadOnly')
      : this.t('sharedPageSubtitle'),
  );

  /** Nome do proprietário do checklist, sem espaços nas extremidades. */
  protected readonly owner = computed<string>(() => (this.sharedMeta()?.owner ?? '').trim());

  /** Seção de perfil resolvida para exibição, quando o compartilhamento inclui perfil. */
  protected readonly sharedProfileSection = computed<ResolvedProfileExportSection | null>(() => {
    const profile = this.sharedMeta()?.profile;
    if (!profile) {
      return null;
    }
    this.i18n.currentLang();
    return buildProfileExportSection(profile, this.i18n);
  });

  /** Rótulo do botão que expande ou oculta a etapa de estilo. */
  protected readonly styleStepToggleLabel = computed<string>(() =>
    this.styleStepExpanded() ? this.t('headerHide') : this.t('headerShow'),
  );

  /** Rótulo do botão que expande ou oculta a etapa de exportação. */
  protected readonly exportStepToggleLabel = computed<string>(() =>
    this.exportStepExpanded() ? this.t('headerHide') : this.t('headerShow'),
  );

  /** Data de geração formatada no idioma atual. */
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

  /** Data de expiração formatada com a contagem regressiva em dias e horas, ou `null` se inválida ou ausente. */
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

  /** Textos resolvidos da pré-visualização, incluindo a seção de perfil. */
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

  /** Token de compartilhamento da rota atual. */
  private currentToken = '';
  /** Conteúdo anterior da meta tag `robots`, restaurado ao sair da página. */
  private previousRobotsContent: string | null = null;
  /** Indica se a meta tag `robots` já existia antes da página. */
  private hadRobotsTag = false;
  /** Conteúdo anterior da meta tag `referrer`, restaurado ao sair da página. */
  private previousReferrerContent: string | null = null;
  /** Indica se a meta tag `referrer` já existia antes da página. */
  private hadReferrerTag = false;

  /** Aplica as metas de privacidade, lê o layout inicial da URL e carrega o checklist pelo token da rota. */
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

  /** Restaura as metas de privacidade alteradas pela página. */
  ngOnDestroy(): void {
    this.restorePrivacyMetaTags();
  }

  /** Traduz uma chave de UI. */
  protected t(key: string): string {
    return this.i18n.translateUi(key);
  }

  /** Recarrega o checklist compartilhado. */
  protected onRetry(): void {
    this.loadSharedChecklist(this.currentToken);
  }

  /** Navega para o painel para o visitante criar o próprio checklist. */
  protected onCreateOwnChecklist(): void {
    void this.router.navigate(APP_ROUTE_COMMANDS.dashboard);
  }

  /** Atualiza o layout de pré-visualização. */
  protected onPreviewLayoutChange(layout: ExportPreviewLayout): void {
    this.selectedLayout.set(layout);
  }

  /** Alterna a etapa de estilo. */
  protected toggleStyleStep(): void {
    this.styleStepExpanded.update((open) => !open);
  }

  /** Alterna a etapa de exportação. */
  protected toggleExportStep(): void {
    this.exportStepExpanded.update((open) => !open);
  }

  /**
   * Intercepta Ctrl+P / Cmd+P quando a exportação está bloqueada pelo dono do link. Shift e Alt entram de propósito:
   * Ctrl+Shift+P e Cmd+Option+P abrem a impressão do sistema em alguns navegadores.
   */
  @HostListener('document:keydown', ['$event'])
  protected onDocumentKeyDown(event: KeyboardEvent): void {
    if (
      this.partnerExportBlocked() &&
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'p'
    ) {
      event.preventDefault();
    }
  }

  /** Exporta a pré-visualização como PNG em tarefa de segundo plano. */
  protected async onExportPng(): Promise<void> {
    if (this.partnerExportBlocked()) {
      return;
    }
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
        // Sem entrega imediata não há conclusão a confirmar, e o overlay não pode cobrir o diálogo.
        shouldShowCompletion: (exportResult) => exportResult.success && !exportResult.delivery,
        run: () => this.pngExport.exportElementAsPng(captureElement, baseFilename),
      });
      this.notifyExportResult(result);
    } finally {
      this.busyFormat.set(null);
    }
  }

  /** Exporta o checklist em PDF no layout selecionado. */
  protected async onExportPdf(): Promise<void> {
    if (this.partnerExportBlocked()) {
      return;
    }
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

  /** Imprime a página usando o nome de exportação como título temporário. */
  protected onPrint(): void {
    if (this.partnerExportBlocked() || !this.hasSchema() || this.busyFormat() !== null) {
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

  /** Exporta o checklist em CSV em segundo plano. */
  protected async onExportCsv(): Promise<void> {
    if (this.partnerExportBlocked()) {
      return;
    }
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

  /** Exporta o checklist em XLSX no layout selecionado. */
  protected async onExportXlsx(): Promise<void> {
    if (this.partnerExportBlocked()) {
      return;
    }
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

  /** Valida o token e carrega o schema e o checklist compartilhado; 404 resulta em "não encontrado". */
  private loadSharedChecklist(token: string): void {
    if (!GUID_REGEX.test(token)) {
      this.status.set('not_found');
      return;
    }

    this.status.set('loading');

    // O link pertence a uma edição: o catálogo vem da edição do link, sem `activate`, para não trocar o catálogo ativo
    // do checklist do próprio visitante. Link sem `versionType` (resposta antiga) é Mínima (`?? Minimal`, nunca falsy).
    this.sharedApi
      .getSharedChecklist(token)
      .pipe(
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            return of(null);
          }
          throw error;
        }),
        switchMap((shared) => {
          if (!shared) {
            return of({ schema: null, shared });
          }
          const versionType = shared.versionType ?? ChecklistVersionType.Minimal;
          return this.checklistCatalog
            .load(buildCatalogRequestForVersion(this.catalogRequest, versionType))
            .pipe(map((schema) => ({ schema, shared })));
        }),
      )
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ schema, shared }) => {
          if (!shared || !schema) {
            this.status.set('not_found');
            return;
          }

          this.schema.set(schema);
          const parsed = this.answersPayload.parseForSchema(shared.answersJson, schema);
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

  /** Impede indexação e envio de referrer enquanto a página está aberta. */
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

  /** Restaura (ou remove) as metas `robots` e `referrer` ao estado anterior. */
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
    const mode = this.selectedLayout();
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `kink-consent-shared-${mode}-${dateStamp}`;
  }

  /** Registra a telemetria da exportação e exibe o feedback de sucesso ou erro. */
  private notifyExportResult(result: ExportResult): void {
    const layout = this.selectedLayout();
    onExportSettled(result, (status) => {
      const delivered = status === 'delivered';
      const failureStatus = status === 'cancelled' ? 'cancelled' : 'error';
      this.telemetry.trackEvent('export_completed', {
        format: result.format,
        layout,
        status: delivered ? 'success' : failureStatus,
        source: 'shared_page',
      });

      if (status === 'cancelled') {
        return;
      }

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
}
