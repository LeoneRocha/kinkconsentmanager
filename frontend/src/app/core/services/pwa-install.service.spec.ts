import { TestBed } from '@angular/core/testing';
import { PwaInstallService } from './pwa-install.service';

describe('PwaInstallService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('should capture beforeinstallprompt and prompt when available', async () => {
    const service = TestBed.inject(PwaInstallService);
    const prompt = jest.fn().mockResolvedValue(undefined);
    const event = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
      platforms: string[];
      preventDefault: () => void;
    };
    event.prompt = prompt;
    event.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });
    event.platforms = ['web'];
    jest.spyOn(event, 'preventDefault');

    window.dispatchEvent(event);
    expect(service.canPrompt()).toBe(true);

    const outcome = await service.promptInstall();
    expect(prompt).toHaveBeenCalled();
    expect(outcome).toBe('accepted');
    expect(service.canPrompt()).toBe(false);
  });

  it('should return unavailable when no deferred prompt exists', async () => {
    const service = TestBed.inject(PwaInstallService);
    await expect(service.promptInstall()).resolves.toBe('unavailable');
  });
});
