import { describe, expect, it } from 'vitest';
import { toSignSummary } from './sign-summary.util';

describe('sign-summary.util', () => {
  describe('toSignSummary', () => {
    it('should count the signed copies and name the files it left out', () => {
      const summary = toSignSummary([
        { kind: 'signed', path: '/t/plan.pdf', destination: '/t/plan signed.pdf', timestamped: true },
        { kind: 'not-pdf', path: '/t/notes.txt' },
        { kind: 'encrypted', path: '/t/secret.pdf' },
        { kind: 'locked', path: '/t/final.pdf' },
        { kind: 'failed', path: '/t/broken.pdf' },
      ]);

      expect(summary).toBe(
        "Signed 1 item - not a PDF: notes.txt - decrypt first: secret.pdf - allows no changes: final.pdf - couldn't sign broken.pdf",
      );
    });

    it('should say when the time is not confirmed', () => {
      const summary = toSignSummary([
        { kind: 'signed', path: '/t/plan.pdf', destination: '/t/plan signed.pdf', timestamped: false },
      ]);

      expect(summary).toBe('Signed 1 item - time not confirmed: plan.pdf');
    });

    it('should not claim a signature when nothing was signed', () => {
      const summary = toSignSummary([{ kind: 'not-pdf', path: '/t/notes.txt' }]);

      expect(summary).toBe('Nothing signed - not a PDF: notes.txt');
    });
  });
});
