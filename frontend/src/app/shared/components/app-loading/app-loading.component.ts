import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LoadingModeService, LoadingTaglineService } from '../../../core/services';
import { SchemaTranslatePipe } from '../../pipes';
import { AbstractFigureComponent } from './abstract-figure';
import { DevilFigureComponent } from './devil-figure';
import { SpinnerFigureComponent } from './spinner-figure';

/** `auto` segue o `LoadingModeService`: sóbrio vira `spinner` e festivo vira `devil`. */
export type AppLoadingVariant = 'auto' | 'spinner' | 'devil' | 'abstract';
type AppLoadingFigure = Exclude<AppLoadingVariant, 'auto'>;
export type AppLoadingSize = 'sm' | 'md' | 'lg';

/** Tira a reticência final (os pontinhos animados a substituem). */
function stripEllipsis(text: string): string {
  return text.replace(/(…|\.{3})$/, '');
}

/** Loading (SVG + CSS): `spinner` neutro (modo sóbrio) ou `devil`/`abstract` animados (modo festivo). */
@Component({
  selector: 'app-loading',
  imports: [
    SchemaTranslatePipe,
    DevilFigureComponent,
    AbstractFigureComponent,
    SpinnerFigureComponent,
  ],
  templateUrl: './app-loading.component.html',
  styleUrl: './app-loading.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLoadingComponent {
  readonly variant = input<AppLoadingVariant>('auto');
  readonly size = input<AppLoadingSize>('md');
  readonly showLabel = input<boolean>(true);

  /** Chave fixa da frase (continuidade com o splash); `null` mantém o sorteio do service. */
  readonly taglineKey = input<string | null>(null);

  private readonly loadingMode = inject(LoadingModeService);

  /** Figura efetiva: `auto` resolve pelo modo (sóbrio = spinner, festivo = diabinho). */
  protected readonly figure = computed<AppLoadingFigure>(() => {
    const variant = this.variant();
    if (variant !== 'auto') {
      return variant;
    }
    return this.loadingMode.isFestive ? 'devil' : 'spinner';
  });

  /** Frase de apoio só com o boneco/laço, ou quando uma chave foi passada explicitamente. */
  protected readonly showTagline = computed<boolean>(
    () => this.figure() !== 'spinner' || this.taglineKey() !== null,
  );

  /** Sorteada uma só vez, na criação. */
  private readonly randomTaglineKey = inject(LoadingTaglineService).pickTaglineKey();
  protected readonly resolvedTaglineKey = computed<string>(
    () => this.taglineKey() ?? this.randomTaglineKey,
  );
  protected readonly stripEllipsis = stripEllipsis;
}
