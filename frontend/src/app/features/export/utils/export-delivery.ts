import { ExportDeliveryStatus, ExportResult } from '../../../core/models';

/**
 * Entrega o desfecho final de uma exportação: na hora quando o arquivo já foi baixado (ou falhou),
 * ou quando o compartilhamento terminar.
 */
export function onExportSettled(
  result: ExportResult,
  notify: (status: ExportDeliveryStatus) => void,
): void {
  if (result.delivery) {
    result.delivery.then(notify, () => notify('failed'));
    return;
  }
  notify(result.success ? 'delivered' : 'failed');
}

/** Texto de erro de uma exportação que não foi entregue. */
export function resolveExportErrorText(
  result: ExportResult,
  status: ExportDeliveryStatus,
  translate: (key: string) => string,
): string {
  if (status === 'unsupported') {
    return translate('exportShareUnsupported');
  }
  if (result.errorKey) {
    return translate(result.errorKey);
  }
  return result.errorMessage || translate('exportError');
}
