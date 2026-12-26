import { InjectionToken } from '@angular/core';
import type {
  AllowedRichTextImageMime,
  ResolvedRichTextSubmission,
  RichTextAttachedImage,
  RichTextImageOptions,
  RichTextImageProcessResult,
} from './rich-text-editor.models';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff] as const;
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46] as const;
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50] as const;
const REENCODE_QUALITIES = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4] as const;
const MARKDOWN_EXTERNAL_OR_DATA_IMAGE_RE = /!\[[^\]]*\]\(\s*(?:https?:|data:|\/\/)[^)]*\)/gi;
const BLOB_URL_RE = /blob:[^\s)]+/g;

/** Contrato injetável de processamento de imagens para facilitar testes em jsdom. */
export interface RichTextImageProcessor {
  process(
    file: File,
    options: RichTextImageOptions,
    remainingBytes: number,
  ): Promise<RichTextImageProcessResult>;
}

/** Verifica se um prefixo de bytes corresponde à assinatura esperada. */
function hasSignature(bytes: Uint8Array, offset: number, signature: readonly number[]): boolean {
  if (bytes.length < offset + signature.length) {
    return false;
  }
  return signature.every((expected, idx) => bytes[offset + idx] === expected);
}

/**
 * Identifica o tipo MIME real pelos primeiros bytes (magic bytes).
 * Ignora extensão e `file.type` fornecidos pelo cliente.
 */
export function detectImageMimeType(bytes: Uint8Array): AllowedRichTextImageMime | null {
  if (hasSignature(bytes, 0, PNG_SIGNATURE)) {
    return 'image/png';
  }
  if (hasSignature(bytes, 0, JPEG_SIGNATURE)) {
    return 'image/jpeg';
  }
  if (hasSignature(bytes, 0, RIFF_SIGNATURE) && hasSignature(bytes, 8, WEBP_SIGNATURE)) {
    return 'image/webp';
  }
  return null;
}

/** Detecta se o conteúdo HTML ou Markdown colado contém imagem externa ou base64. */
export function containsExternalOrBase64Image(raw: string): boolean {
  if (!raw) {
    return false;
  }
  if (/data:image\//i.test(raw)) {
    return true;
  }
  if (/<img\b/i.test(raw)) {
    return true;
  }
  MARKDOWN_EXTERNAL_OR_DATA_IMAGE_RE.lastIndex = 0;
  return MARKDOWN_EXTERNAL_OR_DATA_IMAGE_RE.test(raw);
}

/**
 * Converte HTML colado em texto puro seguro sem usar `innerHTML`.
 * Remove tags de imagem, script, estilo, iframe e svg antes de ler `textContent`.
 */
export function sanitizePastedHtmlToText(html: string): string {
  if (!html) {
    return '';
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  for (const selector of ['script', 'style', 'img', 'svg', 'iframe', 'object', 'embed']) {
    doc.querySelectorAll(selector).forEach((el) => el.remove());
  }

  const text = doc.body.textContent ?? '';
  MARKDOWN_EXTERNAL_OR_DATA_IMAGE_RE.lastIndex = 0;
  return text.replaceAll(MARKDOWN_EXTERNAL_OR_DATA_IMAGE_RE, '').trim();
}

/** Remove referências Markdown para imagens externas ou base64 em texto simples colado. */
export function stripExternalMarkdownImages(text: string): string {
  if (!text) {
    return '';
  }
  MARKDOWN_EXTERNAL_OR_DATA_IMAGE_RE.lastIndex = 0;
  return text.replaceAll(MARKDOWN_EXTERNAL_OR_DATA_IMAGE_RE, '');
}

/**
 * Lê um `File`, valida magic bytes, redimensiona ao `maxDimensionPx` e recria a imagem em `<canvas>`
 * (descartando metadados/EXIF), reduzindo a qualidade até caber em `remainingBytes`.
 */
export async function processAndReencodeImage(
  file: File,
  options: RichTextImageOptions,
  remainingBytes: number,
): Promise<RichTextImageProcessResult> {
  if (remainingBytes <= 0) {
    return { ok: false, reason: 'too_large' };
  }

  let bytes: Uint8Array;
  try {
    const buffer = await file.arrayBuffer();
    bytes = new Uint8Array(buffer);
  } catch {
    return { ok: false, reason: 'processing_failed' };
  }

  const detectedMime = detectImageMimeType(bytes);
  if (detectedMime === null) {
    return { ok: false, reason: 'invalid_type' };
  }

  if (typeof createImageBitmap !== 'function') {
    return { ok: false, reason: 'processing_failed' };
  }

  const rawBlob = new Blob(
    [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
    {
      type: detectedMime,
    },
  );

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(rawBlob);
  } catch {
    return { ok: false, reason: 'invalid_type' };
  }

  try {
    const maxSide = Math.max(bitmap.width, bitmap.height);
    const scale = maxSide > options.maxDimensionPx ? options.maxDimensionPx / maxSide : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      return { ok: false, reason: 'processing_failed' };
    }
    context.drawImage(bitmap, 0, 0, width, height);

    const encodedBlob = await encodeCanvasWithinLimit(canvas, detectedMime, remainingBytes);
    if (!encodedBlob) {
      return { ok: false, reason: 'too_large' };
    }

    return {
      ok: true,
      blob: encodedBlob,
      contentType: encodedBlob.type as AllowedRichTextImageMime,
      sizeBytes: encodedBlob.size,
    };
  } finally {
    bitmap.close();
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: AllowedRichTextImageMime,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function encodeCanvasWithinLimit(
  canvas: HTMLCanvasElement,
  preferredMime: AllowedRichTextImageMime,
  maxBytes: number,
): Promise<Blob | null> {
  // Para PNG, tenta preservar PNG se couber; caso contrário, recodifica em WebP com qualidade decrescente.
  if (preferredMime === 'image/png') {
    const pngBlob = await canvasToBlob(canvas, 'image/png');
    if (pngBlob && pngBlob.size <= maxBytes) {
      return pngBlob;
    }
  }

  const targetMime: AllowedRichTextImageMime =
    preferredMime === 'image/png' ? 'image/webp' : preferredMime;

  for (const quality of REENCODE_QUALITIES) {
    const candidate = await canvasToBlob(canvas, targetMime, quality);
    if (candidate && candidate.size <= maxBytes) {
      return candidate;
    }
  }

  return null;
}

/**
 * Converte referências locais `blob:` em `kcm-image:<n>` (1..N) na ordem de aparição no texto,
 * devolvendo apenas as imagens ainda referenciadas.
 */
export function resolveMarkdownForSubmit(
  markdown: string,
  images: readonly RichTextAttachedImage[],
): ResolvedRichTextSubmission {
  if (!markdown || images.length === 0) {
    return { markdown, orderedImages: [] };
  }

  const byBlobUrl = new Map<string, RichTextAttachedImage>();
  for (const image of images) {
    byBlobUrl.set(image.blobUrl, image);
  }

  const assigned = new Map<string, number>();
  const orderedImages: RichTextAttachedImage[] = [];

  const resolvedMarkdown = markdown.replaceAll(BLOB_URL_RE, (matchedUrl) => {
    const image = byBlobUrl.get(matchedUrl);
    if (!image) {
      return matchedUrl;
    }
    let index = assigned.get(matchedUrl);
    if (index === undefined) {
      orderedImages.push(image);
      index = orderedImages.length;
      assigned.set(matchedUrl, index);
    }
    return `kcm-image:${index}`;
  });

  return { markdown: resolvedMarkdown, orderedImages };
}

/** Token de injeção para o processador de imagens do editor (facilita mocks em testes). */
export const RICH_TEXT_IMAGE_PROCESSOR = new InjectionToken<RichTextImageProcessor>(
  'RICH_TEXT_IMAGE_PROCESSOR',
  {
    providedIn: 'root',
    factory: (): RichTextImageProcessor => ({
      process: processAndReencodeImage,
    }),
  },
);
