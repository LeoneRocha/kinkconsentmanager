import { DOCUMENT, inject, Injectable } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import { ExportDeliveryStatus } from '../../../core/models';
import { UiFeedbackHostService } from '../../../core/services';
import {
  ExportFileReadyDialogComponent,
  ExportFileReadyDialogData,
} from '../components/export-file-ready-dialog';

const OBJECT_URL_REVOKE_DELAY_MS = 60_000;

/**
 * Browser-safe helper for triggering client-side file downloads from Blobs or Data URLs.
 * No iOS/iPadOS o arquivo é entregue somente pela Web Share API: o app nunca abre nem navega para
 * um `blob:`, que não funciona fora do aparelho. Sem a ativação do toque, um diálogo pede um novo toque.
 */
@Injectable({ providedIn: 'root' })
export class FileDownloadService {
  private readonly document = inject(DOCUMENT);
  private readonly feedbackHost = inject(UiFeedbackHostService);

  /**
   * Triggers a download for a binary/text Blob and schedules object URL revocation
   * after a grace period so mobile browsers can read it.
   *
   * @returns `null` quando o download já foi disparado; no iOS/iPadOS, a promessa do desfecho.
   */
  downloadBlob(blob: Blob, filename: string): Promise<ExportDeliveryStatus> | null {
    if (this.isIosDevice()) {
      return this.deliverOnIos(blob, filename);
    }

    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      throw new TypeError('URL.createObjectURL is not available in this environment.');
    }

    const objectUrl = URL.createObjectURL(blob);
    try {
      this.triggerAnchorDownload(objectUrl, filename);
      this.scheduleObjectUrlRevocation(objectUrl);
    } catch (error: unknown) {
      this.revokeObjectUrlNow(objectUrl);
      throw error;
    }
    return null;
  }

  /**
   * Triggers a download from an encoded Data URL (e.g. PNG output).
   * On iOS/iPadOS, converts the Data URL to a Blob first so it can be shared as a file.
   *
   * @returns Mesmo contrato de {@link downloadBlob}.
   */
  downloadDataUrl(dataUrl: string, filename: string): Promise<ExportDeliveryStatus> | null {
    if (this.isIosDevice()) {
      return this.deliverOnIos(this.dataUrlToBlob(dataUrl), filename);
    }
    this.triggerAnchorDownload(dataUrl, filename);
    return null;
  }

  private deliverOnIos(blob: Blob, filename: string): Promise<ExportDeliveryStatus> {
    const nav = this.document.defaultView?.navigator;
    if (
      !nav ||
      typeof File === 'undefined' ||
      typeof nav.share !== 'function' ||
      typeof nav.canShare !== 'function'
    ) {
      return Promise.resolve('unsupported');
    }

    const file = new File([blob], filename, { type: this.normalizeShareMimeType(blob.type) });
    if (!nav.canShare({ files: [file] })) {
      return Promise.resolve('unsupported');
    }

    // A geração pode durar mais que a ativação do toque: sem ela o WebKit recusa o compartilhamento.
    if (nav.userActivation?.isActive === false) {
      return this.offerReadyFile(file);
    }

    return nav.share({ files: [file] }).then(
      (): ExportDeliveryStatus => 'delivered',
      (error: unknown) => this.resolveShareFailure(error, file),
    );
  }

  private resolveShareFailure(
    error: unknown,
    file: File,
  ): ExportDeliveryStatus | Promise<ExportDeliveryStatus> {
    const name = (error as { readonly name?: string } | null)?.name;
    if (name === 'AbortError') {
      return 'cancelled';
    }
    return name === 'NotAllowedError' || name === 'InvalidStateError'
      ? this.offerReadyFile(file)
      : 'failed';
  }

  /** Mantém o arquivo gerado apenas enquanto o diálogo que pede o novo toque está aberto. */
  private offerReadyFile(file: File): Promise<ExportDeliveryStatus> {
    const dialogRef = this.feedbackHost.openCustomModal<
      ExportFileReadyDialogComponent,
      ExportFileReadyDialogData,
      ExportDeliveryStatus
    >({
      component: ExportFileReadyDialogComponent,
      config: { width: 'min(92vw, 28rem)', data: { file } },
    });
    return firstValueFrom(dialogRef.afterClosed().pipe(map((status) => status ?? 'cancelled')));
  }

  private triggerAnchorDownload(href: string, filename: string): void {
    const anchor = this.document.createElement('a');
    anchor.href = href;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';

    const body = this.document.body;
    if (body) {
      body.appendChild(anchor);
    }

    try {
      anchor.click();
    } finally {
      anchor.remove();
    }
  }

  private scheduleObjectUrlRevocation(objectUrl: string): void {
    if (typeof URL.revokeObjectURL !== 'function') {
      return;
    }
    setTimeout(() => {
      this.revokeObjectUrlNow(objectUrl);
    }, OBJECT_URL_REVOKE_DELAY_MS);
  }

  private revokeObjectUrlNow(objectUrl: string): void {
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }

  private isIosDevice(): boolean {
    const nav = this.document.defaultView?.navigator;
    if (!nav) {
      return false;
    }
    const ua = nav.userAgent ?? '';
    const isClassicIos = /iPad|iPhone|iPod/i.test(ua);
    const isIpadOs = /Macintosh/i.test(ua) && (nav.maxTouchPoints ?? 0) > 1;
    return isClassicIos || isIpadOs;
  }

  private normalizeShareMimeType(mimeType: string): string {
    const baseMime = mimeType.split(';', 1)[0]?.trim();
    return baseMime && baseMime.length > 0 ? baseMime : 'application/octet-stream';
  }

  private dataUrlToBlob(dataUrl: string): Blob {
    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex === -1) {
      throw new TypeError('Invalid Data URL format.');
    }

    const header = dataUrl.slice(0, commaIndex);
    const payload = dataUrl.slice(commaIndex + 1);
    const mimeMatch = /^data:([^;,]+)/i.exec(header);
    const mimeType = mimeMatch?.[1] ?? 'application/octet-stream';
    const isBase64 = /;base64$/i.test(header);

    if (!isBase64) {
      return new Blob([decodeURIComponent(payload)], { type: mimeType });
    }

    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.codePointAt(i) ?? 0;
    }
    return new Blob([bytes], { type: mimeType });
  }
}
