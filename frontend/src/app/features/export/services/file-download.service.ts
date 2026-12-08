import { DOCUMENT, inject, Injectable } from '@angular/core';

const OBJECT_URL_REVOKE_DELAY_MS = 60_000;

/**
 * Browser-safe helper for triggering client-side file downloads from Blobs or Data URLs.
 * Includes iOS/iPadOS Safari/WebKit compatibility: delayed object URL revocation,
 * Data URL to Blob conversion, and Web Share / new-tab fallback.
 */
@Injectable({ providedIn: 'root' })
export class FileDownloadService {
  private readonly document = inject(DOCUMENT);

  /**
   * Triggers a download for a binary/text Blob and schedules object URL revocation
   * after a grace period so mobile browsers (especially iOS Safari) can read it.
   */
  downloadBlob(blob: Blob, filename: string): void {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      throw new TypeError('URL.createObjectURL is not available in this environment.');
    }

    const objectUrl = URL.createObjectURL(blob);
    try {
      if (this.isIosDevice()) {
        this.deliverOnIos(blob, objectUrl, filename);
      } else {
        this.triggerAnchorDownload(objectUrl, filename);
      }
      this.scheduleObjectUrlRevocation(objectUrl);
    } catch (error: unknown) {
      this.revokeObjectUrlNow(objectUrl);
      throw error;
    }
  }

  /**
   * Triggers a download from an encoded Data URL (e.g. PNG output).
   * On iOS/iPadOS, converts the Data URL to a Blob first to avoid WebKit Data URL limits.
   */
  downloadDataUrl(dataUrl: string, filename: string): void {
    if (this.isIosDevice() && dataUrl.startsWith('data:')) {
      this.downloadBlob(this.dataUrlToBlob(dataUrl), filename);
      return;
    }
    this.triggerAnchorDownload(dataUrl, filename);
  }

  private deliverOnIos(blob: Blob, objectUrl: string, filename: string): void {
    const win = this.document.defaultView;
    const nav = win?.navigator;

    if (
      nav &&
      typeof File !== 'undefined' &&
      typeof nav.share === 'function' &&
      typeof nav.canShare === 'function'
    ) {
      const shareMimeType = this.normalizeShareMimeType(blob.type);
      const file = new File([blob], filename, {
        type: shareMimeType,
      });
      if (nav.canShare({ files: [file] })) {
        void nav.share({ files: [file], title: filename }).catch((error: unknown) => {
          if (this.isAbortError(error)) {
            return;
          }
          this.triggerIosFallback(objectUrl, filename, true);
        });
        return;
      }
    }

    this.triggerIosFallback(objectUrl, filename, false);
  }

  private triggerIosFallback(objectUrl: string, filename: string, preferNewTab: boolean): void {
    const win = this.document.defaultView;
    if (preferNewTab && win && typeof win.open === 'function') {
      const opened = win.open(objectUrl, '_blank', 'noopener');
      if (opened) {
        return;
      }
    }

    const anchorSupportsDownload =
      typeof HTMLAnchorElement !== 'undefined' && 'download' in HTMLAnchorElement.prototype;
    if (anchorSupportsDownload) {
      this.triggerAnchorDownload(objectUrl, filename);
      return;
    }

    if (win && typeof win.open === 'function') {
      win.open(objectUrl, '_blank', 'noopener');
    }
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

  private isAbortError(error: unknown): boolean {
    return error instanceof Error && error.name === 'AbortError';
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
