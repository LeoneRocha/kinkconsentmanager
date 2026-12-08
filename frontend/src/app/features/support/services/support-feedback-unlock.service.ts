import { inject, Injectable, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { StorageService } from '../../../core/services';
import { fingerprintInvitePassword } from '../utils/tally-embed-url.util';

export const SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY = 'kcm_support_feedback_unlock_v1';

interface SupportFeedbackUnlockEnvelope {
  readonly fingerprint: string;
  readonly unlocked: true;
}

/**
 * Gate local de senha de convite para `/support/feedback`.
 * Compara com `environment.supportFeedback.invitePassword` e persiste unlock em sessionStorage.
 */
@Injectable({ providedIn: 'root' })
export class SupportFeedbackUnlockService {
  private readonly storage = inject(StorageService);
  private readonly unlockedState = signal(false);

  readonly isUnlocked = this.unlockedState.asReadonly();

  constructor() {
    this.restoreFromSession();
  }

  /** Lê a flag atual do environment (não é signal — config de build). */
  isFeatureEnabled(): boolean {
    return environment.supportFeedback.enabled === true;
  }

  tryUnlock(password: string): boolean {
    const expected = environment.supportFeedback.invitePassword.trim();
    if (!expected) {
      this.lock();
      return false;
    }

    const ok = password.trim() === expected;
    if (!ok) {
      return false;
    }

    this.unlockedState.set(true);
    this.persistUnlock(expected);
    return true;
  }

  lock(): void {
    this.unlockedState.set(false);
    this.storage.removeSession(SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY);
  }

  private restoreFromSession(): void {
    if (!this.isFeatureEnabled()) {
      this.unlockedState.set(false);
      this.storage.removeSession(SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY);
      return;
    }

    const expected = environment.supportFeedback.invitePassword.trim();
    if (!expected) {
      this.lock();
      return;
    }

    const saved = this.storage.getSession<SupportFeedbackUnlockEnvelope>(
      SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY,
    );
    if (!saved || saved.unlocked !== true) {
      this.unlockedState.set(false);
      return;
    }

    const currentFingerprint = fingerprintInvitePassword(expected);
    if (saved.fingerprint !== currentFingerprint) {
      this.lock();
      return;
    }

    this.unlockedState.set(true);
  }

  private persistUnlock(expectedPassword: string): void {
    const envelope: SupportFeedbackUnlockEnvelope = {
      unlocked: true,
      fingerprint: fingerprintInvitePassword(expectedPassword),
    };
    this.storage.setSession(SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY, envelope);
  }
}
