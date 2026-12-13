import { describe, expect, it } from 'vitest';
import { toQuarantineSummary } from './quarantine-summary.util';

describe('quarantine-summary.util', () => {
  describe('toQuarantineSummary', () => {
    it.each([
      [1, 'Removed quarantine from 1 item'],
      [3, 'Removed quarantine from 3 items'],
    ])('should count %i cleared', (count, expected) => {
      const summary = toQuarantineSummary(count, []);

      expect(summary).toBe(expected);
    });

    it('should name the items it could not change', () => {
      const summary = toQuarantineSummary(2, ['/t/Tool.app', '/t/notes.txt']);

      expect(summary).toBe("Removed quarantine from 2 items - couldn't change Tool.app, notes.txt");
    });

    it('should not claim a success when every item failed', () => {
      const summary = toQuarantineSummary(0, ['/t/Tool.app']);

      expect(summary).toBe("Couldn't remove quarantine from Tool.app");
    });
  });
});
