import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import { I18nService } from '../../../../core/services';
import {
  CardCarouselComponent,
  CardCarouselItem,
  CardCarouselLabels,
  CardCarouselSlideDirective,
  ReadAloudButtonComponent,
} from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';
import { LandingMediaService } from '../../landing-media.service';
import { LANDING_STORY_SLIDES, LandingStorySlideDef } from '../../landing-story.config';

export type LandingStorySlide = LandingStorySlideDef & CardCarouselItem;

@Component({
  selector: 'app-landing-story-band',
  imports: [
    SchemaTranslatePipe,
    ReadAloudButtonComponent,
    CardCarouselComponent,
    CardCarouselSlideDirective,
  ],
  templateUrl: './landing-story-band.component.html',
  styleUrl: './landing-story-band.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingStoryBandComponent {
  private readonly i18n = inject(I18nService);
  protected readonly mediaService = inject(LandingMediaService);
  protected readonly motion = inject(UI_BEHAVIOR_CONFIG).uiMotion;

  protected readonly activeIndex = signal(0);

  protected readonly slides = computed<readonly LandingStorySlide[]>(() =>
    LANDING_STORY_SLIDES.map((slide) => ({
      ...slide,
      label: this.i18n.translateUi(slide.headlineKey),
    })),
  );

  protected readonly carouselLabels = computed<CardCarouselLabels>(() => ({
    regionLabel: this.i18n.translateUi('landingStoryCarouselRegion'),
    previousLabel: this.i18n.translateUi('landingStoryCarouselPrev'),
    nextLabel: this.i18n.translateUi('landingStoryCarouselNext'),
    goToItemLabel: this.i18n.translateUi('landingStoryCarouselGoTo'),
  }));

  protected speechForSlide(slide: LandingStorySlideDef): string {
    return joinSpeechParts(
      this.i18n.translateUi(slide.kickerKey),
      this.i18n.translateUi(slide.headlineKey),
      this.i18n.translateUi(slide.bodyKey),
      slide.quoteKey ? this.i18n.translateUi(slide.quoteKey) : null,
      slide.quoteFootKey ? this.i18n.translateUi(slide.quoteFootKey) : null,
      slide.bridgeKey ? this.i18n.translateUi(slide.bridgeKey) : null,
      slide.quoteKey ? this.i18n.translateUi('landingStoryQuotesNote') : null,
    );
  }
}
