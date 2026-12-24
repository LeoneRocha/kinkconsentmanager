import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ExportFormat } from '../../../../core/models';

/**
 * Presentational section card providing the portable JSON draft backup download; restoring lives on the
 * checklist start screen.
 */
@Component({
  selector: 'app-export-backup',
  imports: [MatButtonModule],
  templateUrl: './export-backup.component.html',
  styleUrl: './export-backup.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExportBackupComponent {
  readonly busyFormat = input<ExportFormat | null>(null);
  readonly hasSchema = input<boolean>(false);
  readonly sectionLabel = input<string>('3. Backup');
  readonly jsonLabel = input<string>('Exportar JSON');

  readonly exportJson = output<void>();

  protected readonly isBusy = computed<boolean>(() => this.busyFormat() !== null);
  protected readonly actionsDisabled = computed<boolean>(() => !this.hasSchema() || this.isBusy());

  protected onExportJsonClick(): void {
    if (this.actionsDisabled()) {
      return;
    }
    this.exportJson.emit();
  }
}
