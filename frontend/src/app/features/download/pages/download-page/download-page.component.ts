import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService, NotificationService, PwaInstallService } from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';

@Component({
  selector: 'app-download-page',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent],
  templateUrl: './download-page.component.html',
  styleUrl: './download-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DownloadPageComponent {
  private readonly pwaInstall = inject(PwaInstallService);
  private readonly notifications = inject(NotificationService);
  private readonly i18n = inject(I18nService);

  protected readonly homeRoute = APP_ROUTE_COMMANDS.landing;
  protected readonly installing = signal(false);
  protected readonly showChromeHint = signal(false);
  protected readonly isInstalled = this.pwaInstall.isInstalled;
  protected readonly reviewSlots = [1, 2, 3, 4] as const;

  protected async onInstallCompatibility(): Promise<void> {
    if (this.installing()) {
      return;
    }

    this.installing.set(true);
    this.showChromeHint.set(false);

    try {
      const outcome = await this.pwaInstall.promptInstall();

      if (outcome === 'already-installed') {
        this.notifications.info(this.i18n.translateUi('downloadAlreadyInstalled'));
        return;
      }

      if (outcome === 'accepted') {
        this.notifications.success(this.i18n.translateUi('downloadInstallAccepted'));
        return;
      }

      if (outcome === 'dismissed') {
        return;
      }

      this.showChromeHint.set(true);
      this.notifications.info(this.i18n.translateUi('downloadChromeHintToast'));
    } finally {
      this.installing.set(false);
    }
  }

  protected speechForHero(): string {
    return this.join(this.t('title'), this.t('downloadPageTitle'), this.t('downloadPageLead'));
  }

  protected speechForOptions(): string {
    return this.join(
      this.t('downloadCompatLabel'),
      this.t('downloadCompatMeta'),
      this.t('downloadCompatBody'),
      this.t('downloadAndroidLabel'),
      this.t('downloadComingSoon'),
      this.t('downloadIosLabel'),
      this.t('downloadComingSoon'),
    );
  }

  protected speechForChromeHint(): string {
    return this.join(this.t('downloadChromeHintTitle'), this.t('downloadChromeHintBody'));
  }

  protected speechForIphone(): string {
    return this.join(
      this.t('downloadIphoneTitle'),
      this.t('downloadIphoneStep1'),
      this.t('downloadIphoneStep2'),
      this.t('downloadIphoneStep3'),
    );
  }

  protected speechForReviews(): string {
    return this.join(
      this.t('downloadReviewsTitle'),
      this.t('downloadComingSoon'),
      this.t('downloadReviewsLead'),
      this.t('downloadReviewsPlaceholderMeta'),
    );
  }

  private t(key: string): string {
    return this.i18n.translateUi(key);
  }

  private join(...parts: Array<string | null | undefined>): string {
    return joinSpeechParts(...parts);
  }
}
