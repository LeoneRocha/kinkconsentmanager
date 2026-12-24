import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService, I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';
import { LandingMediaService } from '../../landing-media.service';
import { LandingActionsComponent, landingActionKeys } from '../landing-actions';

@Component({
  selector: 'app-landing-hero',
  imports: [LandingActionsComponent, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './landing-hero.component.html',
  styleUrl: './landing-hero.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingHeroComponent {
  private readonly i18n = inject(I18nService);
  protected readonly auth = inject(AuthService);
  protected readonly mediaService = inject(LandingMediaService);

  protected speechForHero(): string {
    const keys = [
      'title',
      'landingHeroHeadline',
      'landingHeroSub',
      'landingHeroPrivacy',
      ...landingActionKeys(this.auth.isAuthenticated()),
    ];
    return joinSpeechParts(...keys.map((key) => this.i18n.translateUi(key)));
  }
}
