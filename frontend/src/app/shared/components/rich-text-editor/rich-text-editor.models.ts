/** Formatos de imagem permitidos no editor (fixos no código por segurança). */
export type AllowedRichTextImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

/** Configuração efetiva de imagens recebida pelo editor (calculada pela página). */
export interface RichTextImageOptions {
  readonly enabled: boolean;
  readonly maxCount: number;
  readonly maxTotalBytes: number;
  readonly maxDimensionPx: number;
}

/** Motivo de recusa de imagem no editor. */
export type RichTextImageRejectionReason =
  | 'disabled'
  | 'invalid_type'
  | 'too_large'
  | 'limit_count'
  | 'external_blocked'
  | 'processing_failed';

/** Evento emitido quando uma imagem é recusada pelo editor. */
export interface RichTextImageRejection {
  readonly reason: RichTextImageRejectionReason;
  readonly fileName?: string;
  readonly maxCount?: number;
  readonly maxTotalBytes?: number;
}

/** Imagem já validada, reduzida e recriada localmente (sem metadados). */
export interface RichTextAttachedImage {
  readonly id: string;
  readonly fileName: string;
  readonly altText: string;
  readonly blobUrl: string;
  readonly blob: Blob;
  readonly contentType: AllowedRichTextImageMime;
  readonly sizeBytes: number;
}

/** Resultado do processamento local de uma imagem. */
export type RichTextImageProcessResult =
  | {
      readonly ok: true;
      readonly blob: Blob;
      readonly contentType: AllowedRichTextImageMime;
      readonly sizeBytes: number;
    }
  | {
      readonly ok: false;
      readonly reason: 'invalid_type' | 'too_large' | 'processing_failed';
    };

/** Resultado da conversão do Markdown de edição para o formato de envio. */
export interface ResolvedRichTextSubmission {
  readonly markdown: string;
  readonly orderedImages: readonly RichTextAttachedImage[];
}
