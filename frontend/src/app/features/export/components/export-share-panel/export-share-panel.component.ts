import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

/**
 * Presentational panel for generating, copying, regenerating and revoking a read-only share link.
 */
@Component({
  selector: 'app-export-share-panel',
  imports: [MatButtonModule],
  templateUrl: './export-share-panel.component.html',
  styleUrl: './export-share-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExportSharePanelComponent {
  readonly isAuthenticated = input<boolean>(false);
  readonly isServerCompleted = input<boolean>(false);
  readonly hasUnsavedChanges = input<boolean>(false);
  readonly isBusy = input<boolean>(false);
  readonly isShareEnabled = input<boolean>(false);
  readonly shareUrl = input<string | null>(null);
  readonly selectedLayout = input<'modern' | 'classic' | null>(null);
  readonly canNativeShare = input<boolean>(false);

  readonly sectionLabel = input.required<string>();
  readonly sectionHint = input.required<string>();
  readonly requiresAuthHint = input.required<string>();
  readonly requiresCompleteHint = input.required<string>();
  readonly pendingSaveHint = input.required<string>();
  readonly generateLabel = input.required<string>();
  readonly copyLabel = input.required<string>();
  readonly nativeShareLabel = input<string>('');
  readonly shareTitle = input<string>('');
  readonly shareText = input<string>('');
  readonly whatsappLabel = input<string>('WhatsApp');
  readonly telegramLabel = input<string>('Telegram');
  readonly emailLabel = input<string>('E-mail');
  readonly openPreviewLabel = input.required<string>();
  readonly regenerateLabel = input.required<string>();
  readonly revokeLabel = input.required<string>();
  readonly urlInputLabel = input.required<string>();
  readonly includeLayoutHint = input.required<string>();
  readonly savePendingLabel = input.required<string>();

  readonly generateShare = output<void>();
  readonly regenerateShare = output<void>();
  readonly revokeShare = output<void>();
  readonly copyShareUrl = output<void>();
  readonly nativeShare = output<void>();
  readonly openPreview = output<void>();
  readonly savePendingFirst = output<void>();

  protected readonly showFallbackShareOptions = signal<boolean>(false);

  protected readonly hasActiveShare = computed<boolean>(
    () => this.isShareEnabled() && Boolean(this.shareUrl()),
  );

  protected readonly whatsappShareUrl = computed<string>(() => {
    const url = this.shareUrl();
    if (!url) {
      return '';
    }
    const text = this.shareText() ? `${this.shareText()} ${url}` : url;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  });

  protected readonly telegramShareUrl = computed<string>(() => {
    const url = this.shareUrl();
    if (!url) {
      return '';
    }
    const text = encodeURIComponent(this.shareText());
    return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${text}`;
  });

  protected readonly emailShareUrl = computed<string>(() => {
    const url = this.shareUrl();
    if (!url) {
      return '';
    }
    const subject = encodeURIComponent(this.shareTitle());
    const body = encodeURIComponent(this.shareText() ? `${this.shareText()}\n${url}` : url);
    return `mailto:?subject=${subject}&body=${body}`;
  });

  protected readonly canGenerate = computed<boolean>(
    () =>
      this.isAuthenticated() &&
      this.isServerCompleted() &&
      !this.hasUnsavedChanges() &&
      !this.isBusy() &&
      !this.hasActiveShare(),
  );

  protected readonly showPendingSave = computed<boolean>(
    () => this.isAuthenticated() && this.hasUnsavedChanges(),
  );

  protected readonly showIncomplete = computed<boolean>(
    () => this.isAuthenticated() && !this.hasUnsavedChanges() && !this.isServerCompleted(),
  );

  protected onGenerateClick(): void {
    if (!this.canGenerate()) {
      return;
    }
    this.generateShare.emit();
  }

  protected onCopyClick(): void {
    if (!this.hasActiveShare() || this.isBusy()) {
      return;
    }
    this.copyShareUrl.emit();
  }

  protected onNativeShareClick(): void {
    if (!this.hasActiveShare() || this.isBusy()) {
      return;
    }
    if (this.canNativeShare()) {
      this.nativeShare.emit();
      return;
    }
    this.showFallbackShareOptions.update((open) => !open);
  }

  protected onOpenPreviewClick(): void {
    if (!this.hasActiveShare()) {
      return;
    }
    this.openPreview.emit();
  }

  protected onRegenerateClick(): void {
    if (!this.hasActiveShare() || this.isBusy()) {
      return;
    }
    this.regenerateShare.emit();
  }

  protected onRevokeClick(): void {
    if (!this.hasActiveShare() || this.isBusy()) {
      return;
    }
    this.revokeShare.emit();
  }

  protected onSavePendingClick(): void {
    if (!this.showPendingSave() || this.isBusy()) {
      return;
    }
    this.savePendingFirst.emit();
  }
}
