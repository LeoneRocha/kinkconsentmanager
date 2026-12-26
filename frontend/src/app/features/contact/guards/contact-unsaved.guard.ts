import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { I18nService, UiFeedbackHostService } from '../../../core/services';

/** Contrato de página com estado de formulário não enviado. */
export interface HasUnsavedContactDraft {
  hasUnsavedChanges(): boolean;
}

/**
 * Solicita confirmação antes de abandonar `/contact` quando há texto digitado ainda não enviado.
 */
export const contactUnsavedGuard: CanDeactivateFn<HasUnsavedContactDraft> = async (component) => {
  if (!component.hasUnsavedChanges()) {
    return true;
  }

  const feedback = inject(UiFeedbackHostService);
  const i18n = inject(I18nService);

  return firstValueFrom(
    feedback.open({
      kind: 'modal',
      modalType: 'confirm',
      title: i18n.translateUi('contactLeaveConfirmTitle'),
      message: i18n.translateUi('contactLeaveConfirmMessage'),
      confirmLabel: i18n.translateUi('contactLeaveConfirmYes'),
      cancelLabel: i18n.translateUi('contactLeaveConfirmNo'),
    }),
  );
};
