import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { ChecklistShareExpiresPreset } from '../../../../core/models';

export interface ShareMetadataSavePayload {
  readonly label: string;
  readonly expiresPreset: ChecklistShareExpiresPreset;
  readonly expiresAtUtc: string | null;
}

export interface ShareGeneratePayload {
  readonly expiresPreset: ChecklistShareExpiresPreset;
  readonly expiresAtUtc: string | null;
}

/**
 * Presentational panel for generating, copying, regenerating and revoking a read-only share link.
 * Paid plans can also edit label and expiration.
 */
@Component({
  selector: 'app-export-share-panel',
  imports: [MatButtonModule, FormsModule],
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
  readonly canEditShareMetadata = input<boolean>(false);
  readonly shareLabel = input<string | null>(null);
  readonly shareExpiresAtUtc = input<string | null>(null);

  readonly sectionLabel = input.required<string>();
  readonly sectionHint = input.required<string>();
  readonly requiresAuthHint = input.required<string>();
  readonly requiresCompleteHint = input.required<string>();
  readonly pendingSaveHint = input.required<string>();
  readonly generateLabel = input.required<string>();
  readonly copyLabel = input.required<string>();
  readonly nativeShareLabel = input<string>('');
  readonly openPreviewLabel = input.required<string>();
  readonly regenerateLabel = input.required<string>();
  readonly revokeLabel = input.required<string>();
  readonly urlInputLabel = input.required<string>();
  readonly includeLayoutHint = input.required<string>();
  readonly savePendingLabel = input.required<string>();
  readonly metadataSectionLabel = input<string>('');
  readonly labelFieldLabel = input<string>('');
  readonly expiresFieldLabel = input<string>('');
  readonly expiresNoneLabel = input<string>('');
  readonly expires30Label = input<string>('');
  readonly expires60Label = input<string>('');
  readonly expires90Label = input<string>('');
  readonly expiresCustomLabel = input<string>('');
  readonly saveMetadataLabel = input<string>('');

  readonly generateShare = output<ShareGeneratePayload>();
  readonly regenerateShare = output<ShareGeneratePayload>();
  readonly revokeShare = output<void>();
  readonly copyShareUrl = output<void>();
  readonly nativeShare = output<void>();
  readonly openPreview = output<void>();
  readonly savePendingFirst = output<void>();
  readonly saveShareMetadata = output<ShareMetadataSavePayload>();

  protected readonly draftLabel = signal<string>('');
  protected readonly draftExpiresPreset = signal<ChecklistShareExpiresPreset>('none');
  protected readonly draftCustomExpires = signal<string>('');
  protected readonly draftCreateExpiresPreset = signal<ChecklistShareExpiresPreset>('none');
  protected readonly draftCreateCustomExpires = signal<string>('');

  protected readonly hasActiveShare = computed<boolean>(
    () => this.isShareEnabled() && Boolean(this.shareUrl()),
  );

  protected readonly showMetadataEditor = computed<boolean>(
    () => this.hasActiveShare() && this.canEditShareMetadata(),
  );

  protected readonly showCreateExpiresOptions = computed<boolean>(
    () => !this.hasActiveShare() && this.canEditShareMetadata() && this.canGenerate(),
  );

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

  protected readonly canSaveMetadata = computed<boolean>(() => {
    if (!this.showMetadataEditor() || this.isBusy()) {
      return false;
    }
    const label = this.draftLabel().trim();
    if (label.length < 1 || label.length > 120) {
      return false;
    }
    if (this.draftExpiresPreset() === 'custom' && !this.draftCustomExpires()) {
      return false;
    }
    return true;
  });

  constructor() {
    effect(() => {
      if (!this.showMetadataEditor()) {
        return;
      }
      this.draftLabel.set(this.shareLabel() ?? '');
      const expires = this.shareExpiresAtUtc();
      if (!expires) {
        this.draftExpiresPreset.set('none');
        this.draftCustomExpires.set('');
        return;
      }
      this.draftExpiresPreset.set('custom');
      this.draftCustomExpires.set(toDatetimeLocalValue(expires));
    });
  }

  protected onGenerateClick(): void {
    if (!this.canGenerate()) {
      return;
    }
    this.generateShare.emit(this.buildGeneratePayload(this.draftCreateExpiresPreset(), this.draftCreateCustomExpires()));
  }

  protected onCopyClick(): void {
    if (!this.hasActiveShare() || this.isBusy()) {
      return;
    }
    this.copyShareUrl.emit();
  }

  protected onNativeShareClick(): void {
    if (!this.hasActiveShare() || !this.canNativeShare() || this.isBusy()) {
      return;
    }
    this.nativeShare.emit();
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
    // Regeneração: paid pode reenviar o draft do editor; free/sem edição = sem expiração.
    const payload = this.canEditShareMetadata()
      ? this.buildGeneratePayload(this.draftExpiresPreset(), this.draftCustomExpires())
      : { expiresPreset: 'none' as const, expiresAtUtc: null };
    this.regenerateShare.emit(payload);
  }

  private buildGeneratePayload(
    preset: ChecklistShareExpiresPreset,
    customLocal: string,
  ): ShareGeneratePayload {
    if (!this.canEditShareMetadata() || preset === 'none') {
      return { expiresPreset: 'none', expiresAtUtc: null };
    }
    return {
      expiresPreset: preset,
      expiresAtUtc: preset === 'custom' ? fromDatetimeLocalValue(customLocal) : null,
    };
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

  protected onSaveMetadataClick(): void {
    if (!this.canSaveMetadata()) {
      return;
    }
    const preset = this.draftExpiresPreset();
    this.saveShareMetadata.emit({
      label: this.draftLabel().trim(),
      expiresPreset: preset,
      expiresAtUtc:
        preset === 'custom' ? fromDatetimeLocalValue(this.draftCustomExpires()) : null,
    });
  }
}

function toDatetimeLocalValue(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDatetimeLocalValue(localValue: string): string | null {
  if (!localValue) {
    return null;
  }
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}
