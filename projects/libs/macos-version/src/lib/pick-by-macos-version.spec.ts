import { describe, expect, it } from 'vitest';
import { pickByMacOsVersion } from './pick-by-macos-version';

const VARIANTS = { 26: 'tahoe', 27: 'next' };

describe('pick-by-macos-version', () => {
  describe('pickByMacOsVersion', () => {
    it.each([
      { majorVersion: 26, expected: 'tahoe' },
      { majorVersion: 27, expected: 'next' },
    ])('should pick the variant of macOS $majorVersion', ({ majorVersion, expected }) => {
      expect(pickByMacOsVersion(VARIANTS, majorVersion)).toBe(expected);
    });

    it('should keep the newest variant on a macOS that has none of its own yet', () => {
      expect(pickByMacOsVersion(VARIANTS, 30)).toBe('next');
    });

    it('should fall back to the oldest variant on an older macOS', () => {
      expect(pickByMacOsVersion(VARIANTS, 15)).toBe('tahoe');
    });
  });
});
