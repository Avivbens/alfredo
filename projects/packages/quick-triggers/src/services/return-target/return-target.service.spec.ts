import { describe, expect, it } from 'vitest';
import { RETURN_TARGET_KEY, RETURN_TARGET_TTL_MS } from '../../config/constants';
import { toMapCache } from './cache.mock';
import { rememberReturnTarget, takeReturnTarget } from './return-target.service';

describe('return-target.service', () => {
  describe('rememberReturnTarget', () => {
    it('should store the app with an expiry', () => {
      const { cache, fake } = toMapCache();

      rememberReturnTarget(cache, 'com.microsoft.VSCode');

      expect(fake.setWithTTL).toHaveBeenCalledWith(
        RETURN_TARGET_KEY,
        { appId: 'com.microsoft.VSCode' },
        { maxAge: RETURN_TARGET_TTL_MS },
      );
    });
  });

  describe('takeReturnTarget', () => {
    it('should give the stored app once, then forget it', () => {
      const { cache } = toMapCache({ [RETURN_TARGET_KEY]: { appId: 'com.microsoft.VSCode' } });

      const first = takeReturnTarget(cache);
      const second = takeReturnTarget(cache);

      expect(first).toEqual({ appId: 'com.microsoft.VSCode' });
      expect(second).toBeNull();
    });

    it('should give nothing when no app is stored', () => {
      const { cache } = toMapCache();

      expect(takeReturnTarget(cache)).toBeNull();
    });

    it('should leave an empty cache unwritten, since each write syncs the file to disk on every press', () => {
      const { cache, fake } = toMapCache();

      takeReturnTarget(cache);

      expect(fake.delete).not.toHaveBeenCalled();
    });

    it('should treat a stored value of another shape as nothing, and clear it', () => {
      const { cache, store } = toMapCache({ [RETURN_TARGET_KEY]: 'com.microsoft.VSCode' });

      const target = takeReturnTarget(cache);

      expect(target).toBeNull();
      expect(store.has(RETURN_TARGET_KEY)).toBe(false);
    });
  });
});
