import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { LOADING_TAGLINE_CLOCK, pickAndRemember } from './loading-tagline.service';
import { I18nService } from './i18n.service';
import { StorageService } from './storage.service';
import {
  MASCOT_MESSAGE_BAG_STORAGE_KEY,
  LOADING_TAGLINE_DATE_KEY_PREFIX,
  resolveLoadingTaglineKeys,
} from './loading-taglines.config';

/** Fonte de aleatoriedade (0 <= n < 1) do sorteio da mensagem do mascote (substituível nos testes). */
export const MASCOT_MESSAGE_RANDOM = new InjectionToken<() => number>('MASCOT_MESSAGE_RANDOM', {
  providedIn: 'root',
  factory: () => () => Math.random(),
});

/** Fonte de aleatoriedade (0 <= n < 1) do sorteio da arma do mascote (substituível nos testes). */
export const MASCOT_FIGURE_RANDOM = new InjectionToken<() => number>('MASCOT_FIGURE_RANDOM', {
  providedIn: 'root',
  factory: () => () => Math.random(),
});

/** Arma do mascote sorteada a cada abertura (mesmos valores do `variant` do `app-devil-figure`). */
export type MascotFigureVariant = 'whip' | 'trident';

/** Chave em `localStorage` com a última arma exibida, para a próxima abertura mostrar a outra. */
export const MASCOT_FIGURE_LAST_STORAGE_KEY = 'kcm:mascot-figure-last';

/** Chaves i18n (namespace `ui`) do pool de mensagens do mascote. */
export const MASCOT_MESSAGE_KEYS: readonly string[] = [
  'mascotEasterEggMessage1',
  'mascotEasterEggMessage2',
  'mascotEasterEggMessage3',
  'mascotEasterEggMessage4',
];

/**
 * Pool sorteado ao abrir: mensagens próprias do mascote + frases do loading da temporada vigente
 * (as frases sazonais entram nas datas festivas). O título "Carregando" do loading não é usado.
 */
export function resolveMascotMessageKeys(
  now: Date,
  availableKeys: readonly string[] = [],
): readonly string[] {
  return [...MASCOT_MESSAGE_KEYS, ...resolveLoadingTaglineKeys(now, availableKeys)];
}

/** Estado do easter egg do mascote (aberto pela página "Sobre nós"): sem tempo automático, fecha por ação do usuário. */
@Injectable({ providedIn: 'root' })
export class MascotEasterEggService {
  private readonly random = inject(MASCOT_MESSAGE_RANDOM);
  private readonly figureRandom = inject(MASCOT_FIGURE_RANDOM);
  private readonly clock = inject(LOADING_TAGLINE_CLOCK);
  private readonly i18n = inject(I18nService);
  private readonly storage = inject(StorageService);
  private readonly visibleState = signal(false);
  private readonly messageKeyState = signal<string>(MASCOT_MESSAGE_KEYS[0]);
  private readonly figureVariantState = signal<MascotFigureVariant>('whip');
  private opener: HTMLElement | null = null;
  /** Já abriu nesta página (fallback de alternância quando o storage falha). */
  private visibleOnce = false;

  readonly visible = this.visibleState.asReadonly();
  /** Chave da mensagem sorteada na última abertura. */
  readonly messageKey = this.messageKeyState.asReadonly();
  /** Arma da última abertura: alterna entre chicote e tridente (a primeira é sorteada). */
  readonly figureVariant = this.figureVariantState.asReadonly();

  /** Abre o overlay, escolhe a arma (a outra da última vez) e a mensagem e guarda o gatilho para o foco. */
  open(trigger?: HTMLElement | null): void {
    const active = document.activeElement;
    this.opener = trigger ?? (active instanceof HTMLElement ? active : null);
    const keys = resolveMascotMessageKeys(
      this.clock(),
      this.i18n.uiKeysMatching(LOADING_TAGLINE_DATE_KEY_PREFIX),
    );
    this.messageKeyState.set(
      pickAndRemember(this.storage, MASCOT_MESSAGE_BAG_STORAGE_KEY, keys, this.random),
    );
    this.figureVariantState.set(this.pickFigureVariant());
    this.visibleOnce = true;
    this.visibleState.set(true);
  }

  /**
   * Mostra a arma diferente da última exibida (persistida entre reloads). Sem histórico ou com storage
   * indisponível, sorteia.
   */
  private pickFigureVariant(): MascotFigureVariant {
    const last = this.readLastFigure();
    let next: MascotFigureVariant;
    if (last === null) {
      next = this.figureRandom() < 0.5 ? 'whip' : 'trident';
    } else {
      next = last === 'whip' ? 'trident' : 'whip';
    }
    try {
      this.storage.setLocal(MASCOT_FIGURE_LAST_STORAGE_KEY, next);
    } catch {
      // Storage indisponível: segue alternando só na memória desta página.
    }
    return next;
  }

  private readLastFigure(): MascotFigureVariant | null {
    try {
      const stored = this.storage.getLocal<unknown>(MASCOT_FIGURE_LAST_STORAGE_KEY);
      if (stored === 'whip' || stored === 'trident') {
        return stored;
      }
    } catch {
      // Storage indisponível: usa a última da memória, se houver.
    }
    return this.visibleOnce ? this.figureVariantState() : null;
  }

  /** Fecha o overlay e devolve o foco ao gatilho. */
  close(): void {
    if (!this.visibleState()) {
      return;
    }
    this.visibleState.set(false);
    this.opener?.focus();
    this.opener = null;
  }
}
