import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { AppMascotComponent } from '../../../../shared/components/app-mascot';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/** Página 403: o usuário está autenticado, mas sem o papel exigido pela rota. */
@Component({
  selector: 'app-forbidden-page',
  imports: [RouterLink, SchemaTranslatePipe, AppMascotComponent],
  templateUrl: './forbidden-page.component.html',
  styleUrl: './forbidden-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForbiddenPageComponent {
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');

  protected readonly homeRoute = APP_ROUTE_COMMANDS.landing;
  protected readonly supportRoute = APP_ROUTE_COMMANDS.supportFeedback;

  constructor() {
    // Ao abrir a página o foco vai ao h1 (o shell não move o foco no roteamento).
    afterNextRender(() => this.title()?.nativeElement.focus());
  }
}
