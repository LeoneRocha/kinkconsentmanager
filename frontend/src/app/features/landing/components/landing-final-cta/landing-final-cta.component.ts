import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinInfoSpeechParts } from '../../../info/pages/info-page-speech.util';

@Component({
  selector: 'app-landing-final-cta',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './landing-final-cta.component.html',
  styleUrl: './landing-final-cta.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFinalCtaComponent {
  private readonly i18n = inject(I18nService);
  protected readonly checklistRoute = APP_ROUTE_COMMANDS.checklist;
  protected readonly downloadRoute = APP_ROUTE_COMMANDS.download;

  protected speechForFinal(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('landingFinalHeadline'),
      this.i18n.translateUi('landingFinalBody'),
      this.i18n.translateUi('landingCtaChecklist'),
      this.i18n.translateUi('landingCtaDownload'),
    );
  }
}
