import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinInfoSpeechParts } from '../../../info/pages/info-page-speech.util';

@Component({
  selector: 'app-landing-privacy-band',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './landing-privacy-band.component.html',
  styleUrl: './landing-privacy-band.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPrivacyBandComponent {
  private readonly i18n = inject(I18nService);
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;

  protected speechForSection(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('landingPrivacyKicker'),
      this.i18n.translateUi('landingPrivacyHeadline'),
      this.i18n.translateUi('landingPrivacyBody'),
      this.i18n.translateUi('landingPrivacyLink'),
    );
  }
}
