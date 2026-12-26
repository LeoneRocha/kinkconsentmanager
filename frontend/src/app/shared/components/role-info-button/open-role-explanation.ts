import { UiFeedbackHostService } from '../../../core/services';

/** Abre a explicação de um papel em um modal informativo, ignorando textos vazios. */
export function openRoleExplanation(
  feedbackHost: UiFeedbackHostService,
  roleName: string,
  explanation: string | undefined,
): void {
  const message = explanation?.trim();
  if (!message) {
    return;
  }
  feedbackHost.modalAlert({ title: roleName, message, icon: 'fa-solid fa-circle-info' });
}
