import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService, NotificationService, PwaInstallService } from '../../../../core/services';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

@Component({
  selector: 'app-download-page',
  imports: [RouterLink, SchemaTranslatePipe],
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

      // No deferred prompt: reveal short Chrome install guidance (browser install mode).
      this.showChromeHint.set(true);
      this.notifications.info(this.i18n.translateUi('downloadChromeHintToast'));
    } finally {
      this.installing.set(false);
    }
  }
}
