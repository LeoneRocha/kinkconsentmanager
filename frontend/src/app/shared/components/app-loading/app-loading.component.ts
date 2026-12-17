import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LoadingTaglineService } from '../../../core/services';
import { SchemaTranslatePipe } from '../../pipes';
import { AbstractFigureComponent } from './abstract-figure';
import { DevilFigureComponent } from './devil-figure';

export type AppLoadingVariant = 'devil' | 'abstract';
export type AppLoadingSize = 'sm' | 'md' | 'lg';

/** Tira a reticência final (os pontinhos animados a substituem). */
function stripEllipsis(text: string): string {
  return text.replace(/(…|\.{3})$/, '');
}

/** Loading animado (SVG + CSS): `devil` ou `abstract`. Fonte visual do splash do `index.html`. */
@Component({
  selector: 'app-loading',
  imports: [SchemaTranslatePipe, DevilFigureComponent, AbstractFigureComponent],
  templateUrl: './app-loading.component.html',
  styleUrl: './app-loading.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLoadingComponent {
  readonly variant = input<AppLoadingVariant>('devil');
  readonly size = input<AppLoadingSize>('md');
  readonly showLabel = input<boolean>(true);

  /** Chave fixa da frase (continuidade com o splash); `null` mantém o sorteio do service. */
  readonly taglineKey = input<string | null>(null);

  /** Sorteada uma só vez, na criação. */
  private readonly randomTaglineKey = inject(LoadingTaglineService).pickTaglineKey();
  protected readonly resolvedTaglineKey = computed<string>(
    () => this.taglineKey() ?? this.randomTaglineKey,
  );
  protected readonly stripEllipsis = stripEllipsis;
}
