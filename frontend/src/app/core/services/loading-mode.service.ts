import { inject, Injectable } from '@angular/core';
import { EffectiveLoadingMode, UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';
import { LOADING_TAGLINE_CLOCK } from './loading-tagline.service';
import { resolveActiveSeasonId } from './loading-taglines.config';

/**
 * Resolve o modo efetivo do loading (`sober` ou `festive`) a partir de `loading.mode`.
 * Em `auto`, vale a data do relógio injetável: festivo só dentro de uma temporada.
 * O valor é fixado na criação (um modo por carga de página), sem alternar no meio do uso.
 */
@Injectable({ providedIn: 'root' })
export class LoadingModeService {
  private readonly mode = inject(UI_BEHAVIOR_CONFIG).loading.mode;
  private readonly clock = inject(LOADING_TAGLINE_CLOCK);

  readonly effectiveMode: EffectiveLoadingMode = this.resolve();

  /** Verdadeiro quando o diabinho, a frase e o tempo mínimo devem ser usados. */
  get isFestive(): boolean {
    return this.effectiveMode === 'festive';
  }

  private resolve(): EffectiveLoadingMode {
    if (this.mode === 'festive') {
      return 'festive';
    }
    if (this.mode === 'auto') {
      return resolveActiveSeasonId(this.clock()) === null ? 'sober' : 'festive';
    }
    return 'sober';
  }
}
