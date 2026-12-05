import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinInfoSpeechParts } from '../../../info/pages/info-page-speech.util';
import { LANDING_STEPS } from '../../landing-steps.config';

@Component({
  selector: 'app-landing-steps',
  imports: [SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './landing-steps.component.html',
  styleUrl: './landing-steps.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingStepsComponent {
  private readonly i18n = inject(I18nService);
  protected readonly steps = LANDING_STEPS;

  protected speechForSteps(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('landingStepsKicker'),
      this.i18n.translateUi('landingStepsHeadline'),
      ...LANDING_STEPS.flatMap((step) => [
        this.i18n.translateUi(step.titleKey),
        this.i18n.translateUi(step.bodyKey),
      ]),
    );
  }
}
