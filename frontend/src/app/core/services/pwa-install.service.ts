import { Injectable, OnDestroy, signal } from '@angular/core';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[];
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaInstallOutcome =
  | 'prompted'
  | 'accepted'
  | 'dismissed'
  | 'already-installed'
  | 'unavailable';

/**
 * Captures Chrome/Edge `beforeinstallprompt` and exposes install helpers for the Download page.
 * Without a deferred prompt (common until criteria are met), callers should show the short Chrome hint.
 */
@Injectable({ providedIn: 'root' })
export class PwaInstallService implements OnDestroy {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private readonly onBeforeInstall = (event: Event): void => {
    event.preventDefault();
    this.deferredPrompt = event as BeforeInstallPromptEvent;
    this.canPrompt.set(true);
  };
  private readonly onAppInstalled = (): void => {
    this.deferredPrompt = null;
    this.canPrompt.set(false);
    this.isInstalled.set(true);
  };

  readonly canPrompt = signal(false);
  readonly isInstalled = signal(this.detectStandalone());

  constructor() {
    if (typeof window === 'undefined') {
      return;
    }
    window.addEventListener('beforeinstallprompt', this.onBeforeInstall);
    window.addEventListener('appinstalled', this.onAppInstalled);
  }

  ngOnDestroy(): void {
    if (typeof window === 'undefined') {
      return;
    }
    window.removeEventListener('beforeinstallprompt', this.onBeforeInstall);
    window.removeEventListener('appinstalled', this.onAppInstalled);
  }

  async promptInstall(): Promise<PwaInstallOutcome> {
    if (this.detectStandalone()) {
      this.isInstalled.set(true);
      return 'already-installed';
    }

    const promptEvent = this.deferredPrompt;
    if (!promptEvent) {
      return 'unavailable';
    }

    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    this.deferredPrompt = null;
    this.canPrompt.set(false);

    if (choice.outcome === 'accepted') {
      this.isInstalled.set(true);
      return 'accepted';
    }
    return 'dismissed';
  }

  private detectStandalone(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    const mediaStandalone = window.matchMedia('(display-mode: standalone)').matches;
    const iosStandalone =
      'standalone' in navigator &&
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    return mediaStandalone || iosStandalone;
  }
}
