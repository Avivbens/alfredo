import { describe, expect, it } from 'vitest';
import type { PdfLockResult } from '../models/pdf-lock.model';
import { toPdfLockSummary } from './pdf-lock-summary.util';

const PLAN: PdfLockResult = { kind: 'encrypted', path: '/t/plan.pdf', destination: '/t/plan encrypted.pdf' };
const NOTES: PdfLockResult = { kind: 'not-pdf', path: '/t/notes.txt' };
const LOCKED: PdfLockResult = { kind: 'already-encrypted', path: '/t/locked.pdf' };
const BROKEN: PdfLockResult = { kind: 'failed', path: '/t/broken.pdf' };

describe('pdf-lock-summary.util', () => {
  describe('toPdfLockSummary', () => {
    it('should count the encrypted copies', () => {
      const summary = toPdfLockSummary([PLAN]);

      expect(summary).toBe('Encrypted 1 item');
    });

    it('should name each file it left out, with the reason', () => {
      const summary = toPdfLockSummary([PLAN, NOTES, LOCKED, BROKEN]);

      expect(summary).toBe(
        "Encrypted 1 item - not a PDF: notes.txt - already encrypted: locked.pdf - couldn't encrypt broken.pdf",
      );
    });

    it('should not claim a copy when nothing was encrypted', () => {
      const summary = toPdfLockSummary([NOTES]);

      expect(summary).toBe('Nothing encrypted - not a PDF: notes.txt');
    });
  });
});
