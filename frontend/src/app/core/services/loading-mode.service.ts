import { inject, Injectable } from '@angular/core';
import { LoadingMode, UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';

/**
 * Expõe o modo do loading (`sober` ou `festive`) definido em `loading.mode` do `ui-behavior.json`.
 * O modo é fixo por build: o splash do `index.html` recebe o mesmo valor em `data-kcm-loader` pelo
 * `boot-loader-mode-updater`, então o splash e o app nunca divergem, sem script nem storage.
 * As temporadas de `loading-seasons.json` só escolhem as frases do festivo.
 */
@Injectable({ providedIn: 'root' })
export class LoadingModeService {
  readonly mode: LoadingMode = inject(UI_BEHAVIOR_CONFIG).loading.mode;

  /** Verdadeiro quando o diabinho e a frase devem ser usados. */
  get isFestive(): boolean {
    return this.mode === 'festive';
  }
}
