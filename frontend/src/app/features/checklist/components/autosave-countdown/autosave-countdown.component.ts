import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';

/** Frequência, em milissegundos, com que a contagem é redesenhada. */
const TICK_MS = 1_000;
const MS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;
/** Texto mantido no lugar da contagem enquanto não há instante, para o layout não pular. */
const IDLE_TEXT = '–:––';

/**
 * Contagem regressiva `m:ss` até o próximo salvamento automático. O restante é calculado pelo relógio, e o tique só
 * existe com um instante definido e a aba visível.
 */
@Component({
  selector: 'app-autosave-countdown',
  imports: [MatTooltipModule],
  templateUrl: './autosave-countdown.component.html',
  styleUrl: './autosave-countdown.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AutosaveCountdownComponent {
  private readonly document = inject(DOCUMENT);

  /** Instante (epoch em ms) do próximo salvamento; `null` quando não há contagem. */
  readonly nextSaveAt = input.required<number | null>();
  /** Explicação da contagem, já traduzida. */
  readonly label = input.required<string>();
  /** Nome acessível do temporizador, já traduzido. */
  readonly ariaLabel = input.required<string>();

  private readonly isPageVisible = signal<boolean>(this.document.visibilityState !== 'hidden');
  /** Instante do último tique; só serve para recalcular o restante. */
  private readonly lastTickAt = signal<number>(Date.now());

  protected readonly remainingText = computed<string>(() => {
    this.lastTickAt();
    const nextSaveAt = this.nextSaveAt();
    if (nextSaveAt === null) {
      return IDLE_TEXT;
    }
    const totalSeconds = Math.max(0, Math.ceil((nextSaveAt - Date.now()) / MS_PER_SECOND));
    const seconds = String(totalSeconds % SECONDS_PER_MINUTE).padStart(2, '0');
    return `${Math.floor(totalSeconds / SECONDS_PER_MINUTE)}:${seconds}`;
  });

  constructor() {
    const onVisibilityChange = (): void => {
      this.isPageVisible.set(this.document.visibilityState !== 'hidden');
    };
    this.document.addEventListener('visibilitychange', onVisibilityChange);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisibilityChange);
    });

    effect((onCleanup) => {
      if (this.nextSaveAt() === null || !this.isPageVisible()) {
        return;
      }
      this.lastTickAt.set(Date.now());
      const handle = setInterval(() => this.lastTickAt.set(Date.now()), TICK_MS);
      onCleanup(() => clearInterval(handle));
    });
  }
}
