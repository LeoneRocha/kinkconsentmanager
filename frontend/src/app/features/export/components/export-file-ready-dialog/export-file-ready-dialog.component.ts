import { ChangeDetectionStrategy, Component, DOCUMENT, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ExportDeliveryStatus } from '../../../../core/models';
import { I18nService } from '../../../../core/services';

export interface ExportFileReadyDialogData {
  readonly file: File;
}

/** Falhas que não pedem aviso: a pessoa fechou a folha de compartilhamento ou ela ainda está aberta. */
const SILENT_SHARE_ERRORS: ReadonlySet<string> = new Set(['AbortError', 'InvalidStateError']);

/**
 * Pede um novo toque para compartilhar um arquivo já gerado. O `navigator.share` é chamado dentro do
 * próprio clique, sem espera antes, para o WebKit aceitar a ativação do toque.
 */
@Component({
  selector: 'app-export-file-ready-dialog',
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './export-file-ready-dialog.component.html',
  styleUrl: './export-file-ready-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExportFileReadyDialogComponent {
  private readonly data = inject<ExportFileReadyDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<ExportFileReadyDialogComponent, ExportDeliveryStatus>>(MatDialogRef);
  private readonly document = inject(DOCUMENT);
  private readonly i18n = inject(I18nService);

  /** Indica que a última tentativa de compartilhar falhou. */
  protected readonly shareFailed = signal(false);
  /** Nome do arquivo pronto. */
  protected readonly filename = this.data.file.name;

  protected t(key: string): string {
    return this.i18n.translateUi(key);
  }

  protected onShare(): void {
    this.shareFailed.set(false);
    this.document.defaultView?.navigator.share({ files: [this.data.file] }).then(
      () => this.dialogRef.close('delivered'),
      (error: unknown) => {
        const name = (error as { readonly name?: string } | null)?.name ?? '';
        this.shareFailed.set(!SILENT_SHARE_ERRORS.has(name));
      },
    );
  }

  protected onCancel(): void {
    this.dialogRef.close('cancelled');
  }
}
