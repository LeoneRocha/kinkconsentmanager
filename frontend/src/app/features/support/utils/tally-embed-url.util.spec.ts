import { fingerprintInvitePassword, isAllowedTallyEmbedUrl } from './tally-embed-url.util';

describe('tally-embed-url.util', () => {
  describe('isAllowedTallyEmbedUrl', () => {
    it('should accept https tally.so embed URLs', () => {
      expect(
        isAllowedTallyEmbedUrl(
          'https://tally.so/embed/1Wl26b?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1',
        ),
      ).toBe(true);
      expect(isAllowedTallyEmbedUrl('https://www.tally.so/embed/abc')).toBe(true);
    });

    it('should reject empty, non-https, or non-tally hosts', () => {
      expect(isAllowedTallyEmbedUrl('')).toBe(false);
      expect(isAllowedTallyEmbedUrl('   ')).toBe(false);
      expect(isAllowedTallyEmbedUrl('http://tally.so/embed/x')).toBe(false);
      expect(isAllowedTallyEmbedUrl('https://evil.example/embed')).toBe(false);
      expect(isAllowedTallyEmbedUrl('https://tally.so.evil.com/embed')).toBe(false);
      expect(isAllowedTallyEmbedUrl('not-a-url')).toBe(false);
    });
  });

  describe('fingerprintInvitePassword', () => {
    it('should be stable for the same password and differ when content changes', () => {
      expect(fingerprintInvitePassword('secret')).toBe(fingerprintInvitePassword('secret'));
      expect(fingerprintInvitePassword('secret')).not.toBe(fingerprintInvitePassword('Secret'));
      expect(fingerprintInvitePassword('')).toMatch(/^0:/);
    });
  });
});
