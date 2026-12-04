import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../../core/routes';
import { SchemaTranslatePipe } from '../../shared/pipes';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, SchemaTranslatePipe],
  templateUrl: './app-footer.component.html',
  styleUrl: './app-footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppFooterComponent {
  readonly appName = input<string>(environment.appName);
  readonly appVersion = input<string>(environment.version);
  readonly buildDate = input<string>(environment.buildDate);
  readonly currentYear = input<number>(new Date().getFullYear());

  protected readonly helpRoute = APP_ROUTE_COMMANDS.help;
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;
  protected readonly termsRoute = APP_ROUTE_COMMANDS.terms;
}
