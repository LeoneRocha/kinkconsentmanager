import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { TermsContentComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

@Component({
  selector: 'app-terms-page',
  imports: [RouterLink, SchemaTranslatePipe, TermsContentComponent],
  templateUrl: './terms-page.component.html',
  styleUrl: './terms-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsPageComponent {
  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;
  protected readonly helpRoute = APP_ROUTE_COMMANDS.help;
}
