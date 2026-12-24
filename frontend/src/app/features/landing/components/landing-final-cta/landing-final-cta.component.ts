import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService, I18nService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';
import { LandingActionsComponent, landingActionKeys } from '../landing-actions';

@Component({
  selector: 'app-landing-final-cta',
  imports: [LandingActionsComponent, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './landing-final-cta.component.html',
  styleUrl: './landing-final-cta.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFinalCtaComponent {
  private readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);

  protected speechForFinal(): string {
    const keys = [
      'landingFinalHeadline',
      'landingFinalBody',
      ...landingActionKeys(this.auth.isAuthenticated()),
    ];
    return joinSpeechParts(...keys.map((key) => this.i18n.translateUi(key)));
  }
}
