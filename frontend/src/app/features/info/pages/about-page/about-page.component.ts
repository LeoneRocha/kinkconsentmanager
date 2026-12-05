import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinInfoSpeechParts } from '../info-page-speech.util';

@Component({
  selector: 'app-about-page',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './about-page.component.html',
  styleUrl: './about-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPageComponent {
  private readonly i18n = inject(I18nService);

  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly landingRoute = APP_ROUTE_COMMANDS.landing;
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;
  protected readonly helpRoute = APP_ROUTE_COMMANDS.help;

  protected speechForHeader(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('aboutPageTitle'),
      this.i18n.translateUi('aboutPageSubtitle'),
    );
  }

  protected speechForMission(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('aboutMissionTitle'),
      this.i18n.translateUi('aboutMissionBody'),
    );
  }

  protected speechForTools(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('aboutToolsTitle'),
      this.i18n.translateUi('aboutToolsBody'),
    );
  }

  protected speechForPractice(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('aboutPracticeTitle'),
      this.i18n.translateUi('aboutPracticeBody'),
    );
  }

  protected speechForClosing(): string {
    return this.i18n.translateUi('aboutClosing');
  }
}
