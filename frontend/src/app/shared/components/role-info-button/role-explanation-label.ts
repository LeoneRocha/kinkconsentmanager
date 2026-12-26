import { I18nService } from '../../../core/services';

/** Nome acessível curto do botão que explica um papel ("Explicação: Top"). */
export function roleExplanationLabel(i18n: I18nService, roleName: string): string {
  return i18n.translateUi('roleExplanationLabel', { role: roleName });
}
