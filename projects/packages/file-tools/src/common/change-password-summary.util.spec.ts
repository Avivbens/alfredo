import { describe, expect, it } from 'vitest';
import type { ChangeResult } from '../models/change-password.model';
import { toChangePasswordSummary } from './change-password-summary.util';

const ARCHIVE: ChangeResult = { kind: 'changed', path: '/t/Archive.zip', destination: '/t/Archive new password.zip' };
const PLAN: ChangeResult = { kind: 'changed', path: '/t/plan.pdf', destination: '/t/plan new password.pdf' };
const PLAIN: ChangeResult = { kind: 'not-encrypted', path: '/t/Plain.zip' };
const NOTES: ChangeResult = { kind: 'unsupported', path: '/t/notes.txt' };
const BROKEN: ChangeResult = { kind: 'failed', path: '/t/broken.pdf' };

describe('change-password-summary.util', () => {
  describe('toChangePasswordSummary', () => {
    it('should count the copies with the new password', () => {
      const summary = toChangePasswordSummary([ARCHIVE, PLAN]);

      expect(summary).toBe('Changed the password of 2 items');
    });

    it('should name each file it left out, with the reason', () => {
      const summary = toChangePasswordSummary([ARCHIVE, PLAIN, NOTES, BROKEN]);

      expect(summary).toBe(
        "Changed the password of 1 item - not encrypted: Plain.zip - not a zip or PDF: notes.txt - couldn't change broken.pdf",
      );
    });

    it('should not claim a copy when nothing changed', () => {
      const summary = toChangePasswordSummary([NOTES]);

      expect(summary).toBe('Nothing changed - not a zip or PDF: notes.txt');
    });
  });
});
