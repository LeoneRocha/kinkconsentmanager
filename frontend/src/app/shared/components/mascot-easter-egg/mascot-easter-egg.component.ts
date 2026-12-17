import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { environment } from '../../../../environments/environment';
import { MascotEasterEggService } from '../../../core/services';
import { SchemaTranslatePipe } from '../../pipes';
import { DevilFigureComponent } from '../app-loading/devil-figure';

/** Overlay do easter egg do mascote: diabinho grande, título, versão e mensagem sorteada (estilo Android). */
@Component({
  selector: 'app-mascot-easter-egg',
  imports: [SchemaTranslatePipe, DevilFigureComponent],
  templateUrl: './mascot-easter-egg.component.html',
  styleUrl: './mascot-easter-egg.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class MascotEasterEggComponent {
  protected readonly egg = inject(MascotEasterEggService);
  protected readonly versionParams = {
    appName: environment.appName,
    version: environment.version,
  };

  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  constructor() {
    // O botão só existe com o overlay aberto: o foco vai para ele assim que renderiza.
    effect(() => this.closeButton()?.nativeElement.focus());
  }

  protected onEscape(): void {
    this.egg.close();
  }
}
