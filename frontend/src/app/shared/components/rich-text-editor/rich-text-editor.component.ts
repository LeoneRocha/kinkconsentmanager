import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  faBold,
  faCode,
  faHeading,
  faImage,
  faItalic,
  faLink,
  faListUl,
  faQuoteLeft,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { I18nService } from '../../../core/services/i18n.service';
import { SchemaTranslatePipe } from '../../pipes/schema-translate.pipe';
import { AppIconComponent } from '../app-icon';
import { countDescriptionLength } from './description-text';
import type {
  RichTextAttachedImage,
  RichTextImageOptions,
  RichTextImageRejection,
  RichTextImageRejectionReason,
} from './rich-text-editor.models';
import {
  RICH_TEXT_IMAGE_PROCESSOR,
  containsExternalOrBase64Image,
  resolveMarkdownForSubmit,
  sanitizePastedHtmlToText,
  stripExternalMarkdownImages,
} from './rich-text-image.processor';

type ToolbarFormatAction = 'bold' | 'italic' | 'heading' | 'list' | 'quote' | 'code' | 'link';

const ACCEPTED_IMAGE_EXTENSIONS = 'image/png,image/jpeg,image/webp';

/**
 * Editor Markdown acessível baseado em `<textarea>`, com barra de formatação,
 * contador de caracteres e suporte opcional a imagens locais sanitizadas (`blob:` -> `kcm-image:<n>`).
 * Adotado no lugar do `@toast-ui/editor` após spike de segurança (decisão D13).
 */
@Component({
  selector: 'app-rich-text-editor',
  imports: [AppIconComponent, SchemaTranslatePipe],
  templateUrl: './rich-text-editor.component.html',
  styleUrl: './rich-text-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RichTextEditorComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly i18n = inject(I18nService);
  private readonly imageProcessor = inject(RICH_TEXT_IMAGE_PROCESSOR);

  readonly value = input<string>('');
  readonly locale = input<string>('pt-BR');
  readonly dark = input<boolean>(false);
  readonly maxLength = input<number>(10000);
  readonly images = input<RichTextImageOptions | null>(null);
  readonly disabled = input<boolean>(false);
  readonly labelId = input<string | null>(null);
  readonly describedById = input<string | null>(null);
  readonly invalid = input<boolean>(false);
  readonly required = input<boolean>(false);
  readonly placeholder = input<string>('');

  readonly valueChange = output<string>();
  readonly imagesChange = output<readonly RichTextAttachedImage[]>();
  readonly imageRejected = output<RichTextImageRejection>();
  readonly ready = output<void>();
  readonly loadFailed = output<void>();

  private readonly textareaRef = viewChild<ElementRef<HTMLTextAreaElement>>('editorTextarea');
  private readonly fileInputRef = viewChild<ElementRef<HTMLInputElement>>('imageFileInput');

  protected readonly acceptedMimeAttr = ACCEPTED_IMAGE_EXTENSIONS;
  protected readonly icons = {
    bold: faBold,
    italic: faItalic,
    heading: faHeading,
    list: faListUl,
    code: faCode,
    quote: faQuoteLeft,
    link: faLink,
    image: faImage,
    trash: faTrashCan,
  } as const;

  protected readonly attachedImages = signal<readonly RichTextAttachedImage[]>([]);
  protected readonly statusAnnouncement = signal<string>('');
  protected readonly isProcessingImage = signal<boolean>(false);
  protected readonly isDraggingOver = signal<boolean>(false);

  protected readonly imagesEnabled = computed<boolean>(() => {
    const cfg = this.images();
    return cfg !== null && cfg.enabled;
  });

  protected readonly currentLength = computed<number>(() => {
    const resolved = resolveMarkdownForSubmit(this.value(), this.attachedImages());
    return countDescriptionLength(resolved.markdown);
  });

  protected readonly totalAttachedBytes = computed<number>(() =>
    this.attachedImages().reduce((sum, img) => sum + img.sizeBytes, 0),
  );

  protected readonly formattedMaxSize = computed<string>(() => {
    const cfg = this.images();
    if (!cfg) {
      return '';
    }
    const kb = Math.round(cfg.maxTotalBytes / 1000);
    return `${kb} KB`;
  });

  private imageSequence = 0;

  constructor() {
    afterNextRender(() => {
      this.ready.emit();
    });

    this.destroyRef.onDestroy(() => {
      for (const image of this.attachedImages()) {
        URL.revokeObjectURL(image.blobUrl);
      }
    });
  }

  protected onTextareaInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.valueChange.emit(target.value);
  }

  protected applyFormat(action: ToolbarFormatAction): void {
    if (this.disabled()) {
      return;
    }
    const textarea = this.textareaRef()?.nativeElement;
    const current = this.value();
    if (!textarea) {
      return;
    }

    const start = textarea.selectionStart ?? current.length;
    const end = textarea.selectionEnd ?? current.length;
    const selected = current.slice(start, end);

    let insertion = '';
    let cursorOffset = 0;

    switch (action) {
      case 'bold': {
        const inner = selected || this.i18n.translateUi('contactEditorBold');
        insertion = `**${inner}**`;
        cursorOffset = start + 2 + inner.length;
        break;
      }
      case 'italic': {
        const inner = selected || this.i18n.translateUi('contactEditorItalic');
        insertion = `*${inner}*`;
        cursorOffset = start + 1 + inner.length;
        break;
      }
      case 'heading': {
        const inner = selected || this.i18n.translateUi('contactEditorHeading');
        insertion = `${this.needsLeadingNewline(current, start)}## ${inner}`;
        cursorOffset = start + insertion.length;
        break;
      }
      case 'list': {
        const inner = selected || this.i18n.translateUi('contactEditorList');
        insertion = `${this.needsLeadingNewline(current, start)}- ${inner}`;
        cursorOffset = start + insertion.length;
        break;
      }
      case 'quote': {
        const inner = selected || this.i18n.translateUi('contactEditorQuote');
        insertion = `${this.needsLeadingNewline(current, start)}> ${inner}`;
        cursorOffset = start + insertion.length;
        break;
      }
      case 'code': {
        if (selected.includes('\n')) {
          insertion = `\n\`\`\`\n${selected}\n\`\`\`\n`;
        } else {
          const inner = selected || this.i18n.translateUi('contactEditorCode');
          insertion = `\`${inner}\``;
        }
        cursorOffset = start + insertion.length;
        break;
      }
      case 'link': {
        const label = selected || this.i18n.translateUi('contactEditorLink');
        insertion = `[${label}](https://)`;
        cursorOffset = start + insertion.length - 1;
        break;
      }
    }

    const next = current.slice(0, start) + insertion + current.slice(end);
    this.valueChange.emit(next);
    this.restoreFocusAndSelection(textarea, cursorOffset);
  }

  protected openFilePicker(): void {
    if (this.disabled() || !this.imagesEnabled()) {
      return;
    }
    this.fileInputRef()?.nativeElement.click();
  }

  protected onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const files = inputEl.files ? Array.from(inputEl.files) : [];
    inputEl.value = '';
    if (files.length > 0) {
      this.handleIncomingImageFiles(files).catch(() => undefined);
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    if (this.disabled()) {
      return;
    }

    const clipboard = event.clipboardData;
    if (!clipboard) {
      return;
    }

    const imageFiles = this.extractImageFiles(clipboard.items, clipboard.files);
    if (imageFiles.length > 0) {
      event.preventDefault();
      this.handleIncomingImageFiles(imageFiles).catch(() => undefined);
      return;
    }

    const html = clipboard.getData('text/html');
    const plain = clipboard.getData('text/plain');
    if (html && containsExternalOrBase64Image(html)) {
      event.preventDefault();
      const safeText = sanitizePastedHtmlToText(html);
      this.insertTextAtCursor(safeText);
      this.emitExternalImageRejection();
      return;
    }

    if (plain && containsExternalOrBase64Image(plain)) {
      event.preventDefault();
      this.insertTextAtCursor(stripExternalMarkdownImages(plain));
      this.emitExternalImageRejection();
    }
  }

  // Só arquivos são interceptados: texto arrastado segue o comportamento nativo do textarea.
  protected onDragOver(event: DragEvent): void {
    if (!this.hasDraggedFiles(event.dataTransfer)) {
      return;
    }
    event.preventDefault();
    this.isDraggingOver.set(!this.disabled() && this.imagesEnabled());
  }

  protected onDragLeave(event: DragEvent): void {
    const container = event.currentTarget as HTMLElement;
    if (!container.contains(event.relatedTarget as Node | null)) {
      this.isDraggingOver.set(false);
    }
  }

  protected onDrop(event: DragEvent): void {
    this.isDraggingOver.set(false);
    const transfer = event.dataTransfer;
    if (!transfer || !this.hasDraggedFiles(transfer)) {
      return;
    }
    // Sem isso o navegador abre o arquivo solto e a mensagem digitada se perde.
    event.preventDefault();
    if (this.disabled()) {
      return;
    }
    const imageFiles = this.extractImageFiles(transfer.items, transfer.files);
    if (imageFiles.length > 0) {
      this.handleIncomingImageFiles(imageFiles).catch(() => undefined);
      return;
    }
    this.emitRejection(this.imagesEnabled() ? 'invalid_type' : 'disabled', transfer.files[0]?.name);
  }

  protected updateAltText(imageId: string, event: Event): void {
    const newAlt = (event.target as HTMLInputElement).value;
    const current = this.attachedImages();
    const target = current.find((item) => item.id === imageId);
    if (!target) {
      return;
    }

    const updated = current.map((item) =>
      item.id === imageId ? { ...item, altText: newAlt } : item,
    );
    this.attachedImages.set(updated);
    this.imagesChange.emit(updated);

    const markdown = this.value();
    const escapedUrl = target.blobUrl.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
    const updatedMarkdown = markdown.replace(
      new RegExp(String.raw`!\[[^\]]*\]\(${escapedUrl}\)`, 'g'),
      `![${newAlt.replaceAll(']', '')}](${target.blobUrl})`,
    );
    if (updatedMarkdown !== markdown) {
      this.valueChange.emit(updatedMarkdown);
    }
  }

  protected removeImage(imageId: string): void {
    const current = this.attachedImages();
    const target = current.find((item) => item.id === imageId);
    if (!target) {
      return;
    }

    const remaining = current.filter((item) => item.id !== imageId);
    this.attachedImages.set(remaining);
    this.imagesChange.emit(remaining);

    const escapedUrl = target.blobUrl.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
    const nextMarkdown = this.value()
      .replace(new RegExp(String.raw`\n?!\[[^\]]*\]\(${escapedUrl}\)`, 'g'), '')
      .trimEnd();
    this.valueChange.emit(nextMarkdown);

    URL.revokeObjectURL(target.blobUrl);
    this.statusAnnouncement.set(this.i18n.translateUi('contactImagesRemovedAnnouncement'));
  }

  private async handleIncomingImageFiles(files: readonly File[]): Promise<void> {
    const cfg = this.images();
    if (!cfg?.enabled) {
      this.emitRejection('disabled', files[0]?.name);
      return;
    }

    this.isProcessingImage.set(true);
    try {
      for (const file of files) {
        if (this.attachedImages().length >= cfg.maxCount) {
          this.emitRejection('limit_count', file.name);
          break;
        }

        const remainingBytes = cfg.maxTotalBytes - this.totalAttachedBytes();
        const result = await this.imageProcessor.process(file, cfg, remainingBytes);
        if (!result.ok) {
          this.emitRejection(result.reason, file.name);
          continue;
        }

        const blobUrl = URL.createObjectURL(result.blob);
        this.imageSequence += 1;
        const altText = file.name.replace(/\.[^.]+$/, '') || `image-${this.imageSequence}`;
        const attached: RichTextAttachedImage = {
          id: `kcm-img-${this.imageSequence}`,
          fileName: file.name,
          altText,
          blobUrl,
          blob: result.blob,
          contentType: result.contentType,
          sizeBytes: result.sizeBytes,
        };

        const nextList = [...this.attachedImages(), attached];
        this.attachedImages.set(nextList);
        this.imagesChange.emit(nextList);

        const separator = this.value().length > 0 && !this.value().endsWith('\n') ? '\n' : '';
        this.insertTextAtCursor(`${separator}![${altText.replaceAll(']', '')}](${blobUrl})`);
        this.statusAnnouncement.set(this.i18n.translateUi('contactImagesAddedAnnouncement'));
      }
    } finally {
      this.isProcessingImage.set(false);
    }
  }

  // Sem imagens, o aviso não pode indicar um botão que não existe.
  private emitExternalImageRejection(): void {
    this.emitRejection(this.imagesEnabled() ? 'external_blocked' : 'disabled');
  }

  private emitRejection(reason: RichTextImageRejectionReason, fileName?: string): void {
    const cfg = this.images();
    this.imageRejected.emit({
      reason,
      fileName,
      maxCount: cfg?.maxCount,
      maxTotalBytes: cfg?.maxTotalBytes,
    });
    this.statusAnnouncement.set(this.resolveRejectionMessage(reason));
  }

  private resolveRejectionMessage(reason: RichTextImageRejectionReason): string {
    switch (reason) {
      case 'disabled':
        return this.i18n.translateUi('contactImagesErrorDisabled');
      case 'invalid_type':
        return this.i18n.translateUi('contactImagesErrorType');
      case 'too_large':
        return this.i18n.translateUi('contactImagesErrorSize', {
          maxSize: this.formattedMaxSize(),
        });
      case 'limit_count':
        return this.i18n.translateUi('contactImagesErrorCount', {
          maxCount: this.images()?.maxCount ?? 0,
        });
      case 'external_blocked':
        return this.i18n.translateUi('contactImagesExternalBlocked');
      case 'processing_failed':
        return this.i18n.translateUi('contactImagesErrorInvalid');
    }
  }

  private hasDraggedFiles(transfer: DataTransfer | null): boolean {
    // Durante o arrasto o navegador só revela o tipo, não a lista de arquivos.
    return Array.from(transfer?.types ?? []).includes('Files');
  }

  private extractImageFiles(
    items: DataTransferItemList | null | undefined,
    files: FileList | null | undefined,
  ): File[] {
    const fromList = this.imageFilesFromList(files);
    return fromList.length > 0 ? fromList : this.imageFilesFromItems(items);
  }

  private imageFilesFromList(files: FileList | null | undefined): File[] {
    return Array.from(files ?? []).filter(
      (file) => file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name),
    );
  }

  private imageFilesFromItems(items: DataTransferItemList | null | undefined): File[] {
    return Array.from(items ?? [])
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);
  }

  private insertTextAtCursor(rawText: string): void {
    // O textarea usa só \n; com \r\n o cursor passaria do fim do texto inserido.
    const text = rawText.replace(/\r\n?/g, '\n');
    const current = this.value();
    const textarea = this.textareaRef()?.nativeElement;
    if (!textarea) {
      this.valueChange.emit(current + text);
      return;
    }

    const start = textarea.selectionStart ?? current.length;
    const end = textarea.selectionEnd ?? current.length;
    const next = current.slice(0, start) + text + current.slice(end);
    this.valueChange.emit(next);
    this.restoreFocusAndSelection(textarea, start + text.length);
  }

  private needsLeadingNewline(text: string, position: number): string {
    if (position === 0 || text[position - 1] === '\n') {
      return '';
    }
    return '\n';
  }

  // Só depois da renderização o textarea já tem o novo valor.
  private restoreFocusAndSelection(textarea: HTMLTextAreaElement, position: number): void {
    if (this.destroyRef.destroyed) {
      return;
    }
    afterNextRender(
      () => {
        textarea.focus();
        textarea.setSelectionRange(position, position);
      },
      { injector: this.injector },
    );
  }
}
