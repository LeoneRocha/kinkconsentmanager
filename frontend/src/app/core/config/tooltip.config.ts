import { Provider } from '@angular/core';
import { MAT_TOOLTIP_DEFAULT_OPTIONS, MatTooltipDefaultOptions } from '@angular/material/tooltip';

/**
 * Padrões dos tooltips de todo o app. Os gestos de toque ficam desligados: com eles o Material grava
 * `touch-action: none` e `user-select: none` no elemento, e arrastar o dedo a partir dele não rola a página.
 */
export const TOOLTIP_DEFAULT_OPTIONS: MatTooltipDefaultOptions = {
  showDelay: 0,
  hideDelay: 0,
  touchendHideDelay: 1500,
  touchGestures: 'off',
};

/** Provedor raiz dos padrões de tooltip. */
export const TOOLTIP_DEFAULT_OPTIONS_PROVIDER: Provider = {
  provide: MAT_TOOLTIP_DEFAULT_OPTIONS,
  useValue: TOOLTIP_DEFAULT_OPTIONS,
};
