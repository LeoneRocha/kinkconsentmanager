import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { StorageService } from '../../../core/services';
import { fingerprintInvitePassword } from '../utils/tally-embed-url.util';
import {
  SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY,
  SupportFeedbackUnlockService,
} from './support-feedback-unlock.service';
import { clearBrowserStorage } from '../../../core/testing/clear-browser-storage';

describe('SupportFeedbackUnlockService', () => {
  const originalConfig = { ...environment.supportFeedback };

  afterEach(() => {
    (environment as { supportFeedback: typeof originalConfig }).supportFeedback = {
      ...originalConfig,
    };
    clearBrowserStorage();
    TestBed.resetTestingModule();
  });

  function setup(invitePassword: string, enabled = true): SupportFeedbackUnlockService {
    (environment as { supportFeedback: typeof originalConfig }).supportFeedback = {
      ...originalConfig,
      enabled,
      invitePassword,
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [SupportFeedbackUnlockService, StorageService],
    });
    return TestBed.inject(SupportFeedbackUnlockService);
  }

  it('should unlock with the expected password and persist session fingerprint', () => {
    const service = setup('invite-ok');

    expect(service.tryUnlock('invite-ok')).toBe(true);
    expect(service.isUnlocked()).toBe(true);

    const saved = TestBed.inject(StorageService).getSession<{
      unlocked: true;
      fingerprint: string;
    }>(SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY);
    expect(saved?.unlocked).toBe(true);
    expect(saved?.fingerprint).toBe(fingerprintInvitePassword('invite-ok'));
  });

  it('should reject invalid password and fail-closed when invitePassword is empty', () => {
    const withPassword = setup('invite-ok');
    expect(withPassword.tryUnlock('wrong')).toBe(false);
    expect(withPassword.isUnlocked()).toBe(false);

    const failClosed = setup('   ');
    expect(failClosed.tryUnlock('anything')).toBe(false);
    expect(failClosed.isUnlocked()).toBe(false);
  });

  it('should restore unlock from sessionStorage and invalidate when password fingerprint changes', () => {
    clearBrowserStorage();
    const first = setup('invite-ok');
    expect(first.tryUnlock('invite-ok')).toBe(true);
    TestBed.resetTestingModule();

    const restored = setup('invite-ok');
    expect(restored.isUnlocked()).toBe(true);
    TestBed.resetTestingModule();

    const invalidated = setup('invite-changed');
    expect(invalidated.isUnlocked()).toBe(false);
    expect(
      TestBed.inject(StorageService).getSession(SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY),
    ).toBeNull();
  });

  it('should clear unlock state on lock()', () => {
    const service = setup('invite-ok');
    expect(service.tryUnlock('invite-ok')).toBe(true);
    service.lock();
    expect(service.isUnlocked()).toBe(false);
    expect(
      TestBed.inject(StorageService).getSession(SUPPORT_FEEDBACK_UNLOCK_STORAGE_KEY),
    ).toBeNull();
  });

  it('should report feature enabled from environment', () => {
    expect(setup('x', true).isFeatureEnabled()).toBe(true);
    TestBed.resetTestingModule();
    clearBrowserStorage();
    expect(setup('x', false).isFeatureEnabled()).toBe(false);
  });
});
