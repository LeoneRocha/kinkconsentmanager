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

/** Página 404 do SPA: mantém a URL digitada e oferece o caminho de volta ao início. */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, SchemaTranslatePipe, AppMascotComponent],
  templateUrl: './not-found-page.component.html',
  styleUrl: './not-found-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPageComponent {
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');

  protected readonly homeRoute = APP_ROUTE_COMMANDS.landing;

  constructor() {
    // Ao abrir a página o foco vai ao h1 (o shell não move o foco no roteamento).
    afterNextRender(() => this.title()?.nativeElement.focus());
  }
}
