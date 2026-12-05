import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinInfoSpeechParts } from '../../../info/pages/info-page-speech.util';
import { LANDING_MEDIA, LandingMediaSlot } from '../../landing-media.config';

@Component({
  selector: 'app-landing-page',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './landing-page.component.html',
  styleUrl: './landing-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPageComponent {
  private readonly i18n = inject(I18nService);

  protected readonly media = LANDING_MEDIA;
  protected readonly signUpRoute = APP_ROUTE_COMMANDS.signUp;
  protected readonly checklistRoute = APP_ROUTE_COMMANDS.checklist;
  protected readonly downloadRoute = APP_ROUTE_COMMANDS.download;
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;

  protected readonly failedSlots = signal<ReadonlySet<LandingMediaSlot>>(new Set());

  protected isMediaFailed(slot: LandingMediaSlot): boolean {
    return this.failedSlots().has(slot);
  }

  protected onMediaError(slot: LandingMediaSlot): void {
    const next = new Set(this.failedSlots());
    next.add(slot);
    this.failedSlots.set(next);
  }

  protected speechForHero(): string {
    return this.join(
      this.t('title'),
      this.t('landingHeroHeadline'),
      this.t('landingHeroSub'),
      this.t('landingHeroPrivacy'),
      this.t('landingCtaChecklist'),
      this.t('landingCtaSignUp'),
    );
  }

  protected speechForProblem(): string {
    return this.join(
      this.t('landingProblemKicker'),
      this.t('landingProblemHeadline'),
      this.t('landingProblemBody'),
      this.t('landingProblemQuote'),
      this.t('landingProblemQuoteFoot'),
      this.t('landingProblemBridge'),
    );
  }

  protected speechForFeaturesHeader(): string {
    return this.join(
      this.t('landingFeaturesKicker'),
      this.t('landingFeaturesHeadline'),
      this.t('landingFeaturesLead'),
    );
  }

  protected speechForLimitsFeature(): string {
    return this.join(
      this.t('landingFeatureLimitsTitle'),
      this.t('landingFeatureLimitsTagline'),
      this.t('landingFeatureLimitsBody'),
    );
  }

  protected speechForPrivacyFeature(): string {
    return this.join(
      this.t('landingFeaturePrivacyTitle'),
      this.t('landingFeaturePrivacyTagline'),
      this.t('landingFeaturePrivacyBody'),
    );
  }

  protected speechForExportFeature(): string {
    return this.join(
      this.t('landingFeatureExportTitle'),
      this.t('landingFeatureExportTagline'),
      this.t('landingFeatureExportBody'),
    );
  }

  protected speechForSteps(): string {
    return this.join(
      this.t('landingStepsKicker'),
      this.t('landingStepsHeadline'),
      this.t('landingStep1Title'),
      this.t('landingStep1Body'),
      this.t('landingStep2Title'),
      this.t('landingStep2Body'),
      this.t('landingStep3Title'),
      this.t('landingStep3Body'),
    );
  }

  protected speechForPrivacySection(): string {
    return this.join(
      this.t('landingPrivacyKicker'),
      this.t('landingPrivacyHeadline'),
      this.t('landingPrivacyBody'),
      this.t('landingPrivacyLink'),
    );
  }

  protected speechForFinalCta(): string {
    return this.join(
      this.t('landingFinalHeadline'),
      this.t('landingFinalBody'),
      this.t('landingCtaChecklist'),
      this.t('landingCtaDownload'),
    );
  }

  private t(key: string): string {
    return this.i18n.translateUi(key);
  }

  private join(...parts: Array<string | null | undefined>): string {
    return joinInfoSpeechParts(...parts);
  }
}
