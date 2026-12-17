import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';

/** Estado do easter egg: duplo clique na marca do header exibe o loading em tela cheia por 15 s. */
@Injectable({ providedIn: 'root' })
export class LoadingEasterEggService {
  private readonly config = inject(UI_BEHAVIOR_CONFIG).loading;
  private readonly visibleState = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly visible = this.visibleState.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearTimer());
  }

  /** Liga o overlay e (re)inicia o desligamento automático. */
  trigger(): void {
    this.clearTimer();
    this.visibleState.set(true);
    this.timer = setTimeout(() => this.dismiss(), this.config.easterEggDurationMs);
  }

  /** Desliga o overlay e cancela o timer pendente. */
  dismiss(): void {
    this.clearTimer();
    this.visibleState.set(false);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
