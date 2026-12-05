import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  LandingFeaturesComponent,
  LandingFinalCtaComponent,
  LandingHeroComponent,
  LandingPrivacyBandComponent,
  LandingStepsComponent,
  LandingStoryBandComponent,
} from '../../components';
import { LandingMediaService } from '../../landing-media.service';

/**
 * Landing page shell — composes section components.
 * Provide `LandingMediaService` here so hero/story/features share media fallback state.
 */
@Component({
  selector: 'app-landing-page',
  imports: [
    LandingHeroComponent,
    LandingStoryBandComponent,
    LandingFeaturesComponent,
    LandingStepsComponent,
    LandingPrivacyBandComponent,
    LandingFinalCtaComponent,
  ],
  providers: [LandingMediaService],
  templateUrl: './landing-page.component.html',
  styleUrl: './landing-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPageComponent {}
