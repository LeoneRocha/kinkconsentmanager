import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { SchemaTranslatePipe } from '../../pipes/schema-translate.pipe';
import { TermsContentComponent } from '../terms-content';

/**
 * Modal reutilizável para leitura completa dos Termos de Uso sem sair do fluxo atual
 * (cadastro por e-mail ou popup de aceite pós-login).
 */
@Component({
  selector: 'app-terms-reader-dialog',
  imports: [MatDialogModule, MatButtonModule, SchemaTranslatePipe, TermsContentComponent],
  templateUrl: './terms-reader-dialog.component.html',
  styleUrl: './terms-reader-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsReaderDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<TermsReaderDialogComponent, void>);

  protected onClose(): void {
    this.dialogRef.close();
  }
}
