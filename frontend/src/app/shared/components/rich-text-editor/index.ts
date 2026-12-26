export { countDescriptionLength } from './description-text';
export { RichTextEditorComponent } from './rich-text-editor.component';
export {
  RICH_TEXT_IMAGE_PROCESSOR,
  containsExternalOrBase64Image,
  detectImageMimeType,
  processAndReencodeImage,
  resolveMarkdownForSubmit,
  sanitizePastedHtmlToText,
  stripExternalMarkdownImages,
  type RichTextImageProcessor,
} from './rich-text-image.processor';
export type {
  AllowedRichTextImageMime,
  ResolvedRichTextSubmission,
  RichTextAttachedImage,
  RichTextImageOptions,
  RichTextImageProcessResult,
  RichTextImageRejection,
  RichTextImageRejectionReason,
} from './rich-text-editor.models';
