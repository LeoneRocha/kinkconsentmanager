import { inject, Injectable, InjectionToken } from '@angular/core';
import { ExportResult } from '../../../core/models';
import { FileDownloadService } from './file-download.service';

export type PngRendererFn = (element: HTMLElement) => Promise<string>;
export type ImageCanvasRendererFn = (element: HTMLElement) => Promise<HTMLCanvasElement>;

// O WebKit no iOS limita a área do canvas a cerca de 16,7 MP (4096 x 4096); cada lado pode passar de 4096.
// A dimensão segue o teto aplicado pelo próprio `html-to-image`.
const MAX_IOS_CANVAS_PIXELS = 15_000_000;
const MAX_IOS_CANVAS_DIMENSION = 16_384;
const MAX_PIXEL_RATIO = 2;
// Imagem moderna: 1600 px de superfície viram 2400 px; texto nítido ao ampliar com cerca de metade do peso.
const JPEG_PIXEL_RATIO = 1.5;
const JPEG_QUALITY = 0.85;
const PNG_MIN_WIDTH = 1200;
const MODERN_CAPTURE_WIDTH = 1600;

function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent ?? '';
  return (
    /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1)
  );
}

export function resolvePngPixelRatio(
  width: number,
  height: number,
  maxRatio = MAX_PIXEL_RATIO,
): number {
  if (!isIosBrowser()) {
    return maxRatio;
  }
  const areaScale = Math.sqrt(MAX_IOS_CANVAS_PIXELS / Math.max(width * height, 1));
  const dimScale = MAX_IOS_CANVAS_DIMENSION / Math.max(width, height, 1);
  // Sem piso: em alturas extremas, um mínimo estouraria o limite e o canvas sairia vazio.
  return Math.min(maxRatio, areaScale, dimScale);
}

/** Um canvas acima do limite do navegador produz `data:,`, sem conteúdo. */
function isEmptyDataUrl(dataUrl: string): boolean {
  const trimmed = dataUrl.trim();
  return trimmed.length === 0 || (trimmed.startsWith('data:') && /^[^,]*,$/.test(trimmed));
}

async function waitForFonts(): Promise<void> {
  try {
    const fonts = document.fonts;
    if (fonts) {
      await Promise.race([fonts.ready, new Promise<void>((resolve) => setTimeout(resolve, 250))]);
    }
  } catch {
    // Ignore font readiness failures in restricted environments
  }
}

function buildCaptureOptions(element: HTMLElement, minWidth: number, maxRatio: number) {
  const width = Math.max(element.scrollWidth, element.offsetWidth, minWidth);
  const height = Math.max(element.scrollHeight, element.offsetHeight, 1);
  return {
    pixelRatio: resolvePngPixelRatio(width, height, maxRatio),
    backgroundColor: '#ffffff',
    width,
    height,
    style: {
      margin: '0',
      transform: 'none',
    },
  };
}

/**
 * Injectable PNG rendering adapter wrapping `html-to-image` dynamic import for clean testability.
 */
export const PNG_RENDERER = new InjectionToken<PngRendererFn>('PNG_RENDERER', {
  providedIn: 'root',
  factory:
    () =>
    async (element: HTMLElement): Promise<string> => {
      const { toPng } = await import('html-to-image');
      await waitForFonts();
      const options = buildCaptureOptions(element, PNG_MIN_WIDTH, MAX_PIXEL_RATIO);

      try {
        return await toPng(element, options);
      } catch {
        return toPng(element, { ...options, skipFonts: true });
      }
    },
});

/** Adaptador de `toCanvas` do `html-to-image`, usado na imagem JPEG da Visualização Moderna. */
export const IMAGE_CANVAS_RENDERER = new InjectionToken<ImageCanvasRendererFn>(
  'IMAGE_CANVAS_RENDERER',
  {
    providedIn: 'root',
    factory:
      () =>
      async (element: HTMLElement): Promise<HTMLCanvasElement> => {
        const { toCanvas } = await import('html-to-image');
        await waitForFonts();
        const options = buildCaptureOptions(element, MODERN_CAPTURE_WIDTH, JPEG_PIXEL_RATIO);

        try {
          return await toCanvas(element, options);
        } catch {
          return toCanvas(element, { ...options, skipFonts: true });
        }
      },
  },
);

function canvasToJpegBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', JPEG_QUALITY);
  });
}

/**
 * Exports a rendered preview DOM container as a high-resolution PNG or JPEG image.
 */
@Injectable({ providedIn: 'root' })
export class PngExportService {
  private readonly fileDownload = inject(FileDownloadService);
  private readonly pngRenderer = inject(PNG_RENDERER);
  private readonly canvasRenderer = inject(IMAGE_CANVAS_RENDERER);

  /**
   * Renders the given DOM element to a PNG Data URL.
   */
  renderElementToPng(element: HTMLElement): Promise<string> {
    return this.pngRenderer(element);
  }

  /**
   * Captures the given DOM element as PNG and triggers a browser file download.
   */
  async exportElementAsPng(element: HTMLElement, filename?: string): Promise<ExportResult> {
    const resolvedFilename = this.resolveFilename(filename);

    if (!element) {
      return {
        format: 'png',
        filename: resolvedFilename,
        success: false,
        errorMessage: 'Target DOM element is required for PNG export.',
      };
    }

    try {
      const dataUrl = await this.renderElementToPng(element);
      if (!dataUrl || isEmptyDataUrl(dataUrl)) {
        return {
          format: 'png',
          filename: resolvedFilename,
          success: false,
          errorMessage: 'Generated PNG data URL is empty.',
          errorKey: 'exportEmptyImageError',
        };
      }

      const delivery = this.fileDownload.downloadDataUrl(dataUrl, resolvedFilename);
      return {
        format: 'png',
        filename: resolvedFilename,
        success: true,
        ...(delivery && { delivery }),
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unexpected error during PNG generation.';
      return {
        format: 'png',
        filename: resolvedFilename,
        success: false,
        errorMessage,
      };
    }
  }

  /** Captura o elemento como JPEG de fundo branco e dispara o download de `<filename>.jpg`. */
  async exportElementAsJpeg(element: HTMLElement, filename: string): Promise<ExportResult> {
    const result = { format: 'jpeg' as const, filename: `${filename}.jpg` };

    try {
      const canvas = await this.canvasRenderer(element);
      // Um canvas acima do limite do navegador sai sem área ou sem conteúdo.
      const blob = canvas.width > 0 && canvas.height > 0 ? await canvasToJpegBlob(canvas) : null;
      if (!blob || blob.size === 0) {
        return {
          ...result,
          success: false,
          errorMessage: 'Generated image blob is empty.',
          errorKey: 'exportEmptyImageError',
        };
      }

      const delivery = this.fileDownload.downloadBlob(blob, result.filename);
      return { ...result, success: true, ...(delivery && { delivery }) };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unexpected error during image generation.';
      return { ...result, success: false, errorMessage };
    }
  }

  private resolveFilename(filename?: string): string {
    const trimmed = filename?.trim();
    if (trimmed && trimmed.length > 0) {
      return trimmed.toLowerCase().endsWith('.png') ? trimmed : `${trimmed}.png`;
    }
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `kink-consent-checklist-${dateStamp}.png`;
  }
}
