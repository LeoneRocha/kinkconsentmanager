import { AriaDescriber } from '@angular/cdk/a11y';
import { Directive } from '@angular/core';

/** `AriaDescriber` que não descreve nada. */
const SILENT_DESCRIBER: Pick<AriaDescriber, 'describe' | 'removeDescription'> = {
  describe: () => undefined,
  removeDescription: () => undefined,
};

/**
 * Impede que o `matTooltip` do mesmo elemento vire `aria-describedby`. Serve a botões de explicação, em que
 * o leitor de tela leria o texto inteiro a cada foco; o texto completo continua no tooltip e no modal.
 */
@Directive({
  selector: '[appSilentTooltipDescription]',
  providers: [{ provide: AriaDescriber, useValue: SILENT_DESCRIBER }],
})
export class SilentTooltipDescriptionDirective {}
