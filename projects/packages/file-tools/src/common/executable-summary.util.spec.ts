import { describe, expect, it } from 'vitest';
import { toExecutableSummary } from './executable-summary.util';

describe('executable-summary.util', () => {
  describe('toExecutableSummary', () => {
    it.each([
      [1, 'Made 1 item executable'],
      [3, 'Made 3 items executable'],
    ])('should count %i changed', (count, expected) => {
      const summary = toExecutableSummary(count, []);

      expect(summary).toBe(expected);
    });

    it('should name the items it skipped', () => {
      const summary = toExecutableSummary(1, ['/t/bin']);

      expect(summary).toBe('Made 1 item executable - skipped bin');
    });

    it('should not claim a success when every item was skipped', () => {
      const summary = toExecutableSummary(0, ['/t/bin']);

      expect(summary).toBe("Couldn't make bin executable");
    });
  });
});
