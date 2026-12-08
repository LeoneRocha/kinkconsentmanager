import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { SupportFeedbackGateComponent } from '../../components/support-feedback-gate';
import { SupportTallyEmbedComponent } from '../../components/support-tally-embed';
import { SupportFeedbackUnlockService } from '../../services/support-feedback-unlock.service';
import { isAllowedTallyEmbedUrl } from '../../utils/tally-embed-url.util';

type SupportFeedbackTab = 'suggestion' | 'bugReport';

interface ActiveSupportForm {
  readonly id: SupportFeedbackTab;
  readonly embedUrl: string;
  readonly tabTestId: string;
  readonly embedTestId: string;
  readonly labelKey: string;
}

@Component({
  selector: 'app-support-feedback-page',
  imports: [
    RouterLink,
    SchemaTranslatePipe,
    SupportFeedbackGateComponent,
    SupportTallyEmbedComponent,
  ],
  templateUrl: './support-feedback-page.component.html',
  styleUrl: './support-feedback-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupportFeedbackPageComponent implements OnInit {
  private readonly unlockService = inject(SupportFeedbackUnlockService);
  private readonly router = inject(Router);

  protected readonly helpRoute = APP_ROUTE_COMMANDS.help;
  protected readonly homeRoute = APP_ROUTE_COMMANDS.landing;
  protected readonly supportEmail = environment.supportEmail;
  protected readonly supportMailto = `mailto:${environment.supportEmail}`;

  protected readonly isUnlocked = this.unlockService.isUnlocked;

  protected isFeatureEnabled(): boolean {
    return this.unlockService.isFeatureEnabled();
  }

  protected readonly activeTab = signal<SupportFeedbackTab>('suggestion');

  protected readonly activeForms = computed<readonly ActiveSupportForm[]>(() => {
    const cfg = environment.supportFeedback;
    const forms: ActiveSupportForm[] = [];

    const suggestionUrl = cfg.suggestion.embedUrl.trim();
    if (cfg.suggestion.enabled === true && isAllowedTallyEmbedUrl(suggestionUrl)) {
      forms.push({
        id: 'suggestion',
        embedUrl: suggestionUrl,
        tabTestId: 'support-feedback-tab-suggestion',
        embedTestId: 'support-feedback-tally-suggestion',
        labelKey: 'supportFeedbackTabSuggestion',
      });
    }

    const bugUrl = cfg.bugReport.embedUrl.trim();
    if (cfg.bugReport.enabled === true && isAllowedTallyEmbedUrl(bugUrl)) {
      const duplicate =
        forms.length === 1 && forms[0]!.embedUrl === bugUrl;
      if (!duplicate) {
        forms.push({
          id: 'bugReport',
          embedUrl: bugUrl,
          tabTestId: 'support-feedback-tab-bug',
          embedTestId: 'support-feedback-tally-bug',
          labelKey: 'supportFeedbackTabBug',
        });
      }
    }

    return forms;
  });

  protected readonly selectedForm = computed<ActiveSupportForm | null>(() => {
    const forms = this.activeForms();
    if (forms.length === 0) {
      return null;
    }
    if (forms.length === 1) {
      return forms[0]!;
    }
    return forms.find((form) => form.id === this.activeTab()) ?? forms[0]!;
  });

  protected readonly showTabs = computed(() => this.activeForms().length > 1);

  ngOnInit(): void {
    if (!this.isFeatureEnabled()) {
      void this.router.navigate(APP_ROUTE_COMMANDS.help);
    }
  }

  protected selectTab(tab: SupportFeedbackTab): void {
    this.activeTab.set(tab);
  }

  protected lockAgain(): void {
    this.unlockService.lock();
  }
}
