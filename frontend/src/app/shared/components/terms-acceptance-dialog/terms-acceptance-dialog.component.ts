import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Observable, take } from 'rxjs';
import { SchemaTranslatePipe } from '../../pipes/schema-translate.pipe';
import { TermsContentComponent } from '../terms-content';

export interface TermsAcceptanceDialogData {
  readonly onAccept: () => Observable<unknown>;
  readonly onReadTerms: () => void;
}

/**
 * Popup reutilizável e desacoplado (Dumb) de aceitação obrigatória dos Termos de Uso.
 * Exibe o componente reutilizável de termos, link de leitura e checkbox de aceite.
 */
@Component({
  selector: 'app-terms-acceptance-dialog',
  imports: [MatDialogModule, MatButtonModule, SchemaTranslatePipe, TermsContentComponent],
  templateUrl: './terms-acceptance-dialog.component.html',
  styleUrl: './terms-acceptance-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsAcceptanceDialogComponent {
  protected readonly data = inject<TermsAcceptanceDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<TermsAcceptanceDialogComponent, boolean>);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly accepted = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected onToggleAccepted(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.accepted.set(Boolean(target?.checked));
    this.errorMessage.set(null);
  }

  protected onReadTerms(): void {
    this.data.onReadTerms();
  }

  protected onIgnore(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.dialogRef.close(false);
  }

  protected onConfirm(): void {
    if (!this.accepted() || this.isSubmitting()) {
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    this.data
      .onAccept()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.dialogRef.close(true);
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          const msg = err instanceof Error && err.message.trim() ? err.message.trim() : null;
          this.errorMessage.set(msg);
        },
      });
  }
}
