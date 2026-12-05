import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinInfoSpeechParts } from '../../../info/pages/info-page-speech.util';
import { LANDING_FEATURE_ROWS, LandingFeatureRowDef } from '../../landing-features.config';
import { LandingMediaService } from '../../landing-media.service';

@Component({
  selector: 'app-landing-features',
  imports: [SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './landing-features.component.html',
  styleUrl: './landing-features.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFeaturesComponent {
  private readonly i18n = inject(I18nService);
  protected readonly mediaService = inject(LandingMediaService);
  protected readonly rows = LANDING_FEATURE_ROWS;

  protected speechForHeader(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('landingFeaturesKicker'),
      this.i18n.translateUi('landingFeaturesHeadline'),
      this.i18n.translateUi('landingFeaturesLead'),
    );
  }

  protected speechForRow(row: LandingFeatureRowDef): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi(row.titleKey),
      this.i18n.translateUi(row.taglineKey),
      this.i18n.translateUi(row.bodyKey),
    );
  }
}
