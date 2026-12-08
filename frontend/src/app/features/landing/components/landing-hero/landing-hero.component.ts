import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { AuthService, I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinInfoSpeechParts } from '../../../info/pages/info-page-speech.util';
import { LandingMediaService } from '../../landing-media.service';

@Component({
  selector: 'app-landing-hero',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './landing-hero.component.html',
  styleUrl: './landing-hero.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingHeroComponent {
  private readonly i18n = inject(I18nService);
  protected readonly auth = inject(AuthService);
  protected readonly mediaService = inject(LandingMediaService);

  protected readonly signInRoute = APP_ROUTE_COMMANDS.signin;
  protected readonly checklistRoute = APP_ROUTE_COMMANDS.checklist;

  protected speechForHero(): string {
    const parts = [
      this.i18n.translateUi('title'),
      this.i18n.translateUi('landingHeroHeadline'),
      this.i18n.translateUi('landingHeroSub'),
      this.i18n.translateUi('landingHeroPrivacy'),
      this.i18n.translateUi('landingCtaChecklist'),
    ];
    if (!this.auth.isAuthenticated()) {
      parts.push(this.i18n.translateUi('landingCtaSignIn'));
    }
    return joinInfoSpeechParts(...parts);
  }
}
