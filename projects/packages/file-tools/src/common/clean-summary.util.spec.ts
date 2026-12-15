import { describe, expect, it } from 'vitest';
import type { CleanResult } from '../models/clean-result.model';
import { toCleanSummary } from './clean-summary.util';

const FOLDER = '/t/Trip/Clean Files';
const PHOTO: CleanResult = { kind: 'cleaned', path: '/t/Trip/photo.jpg' };
const PLAN: CleanResult = { kind: 'cleaned', path: '/t/Trip/plan.pdf' };
const ALBUM: CleanResult = { kind: 'skipped', path: '/t/Trip/Album' };
const LOCKED: CleanResult = { kind: 'failed', path: '/t/Trip/locked.pdf' };

describe('clean-summary.util', () => {
  describe('toCleanSummary', () => {
    it('should count the clean copies and name their folder', () => {
      const summary = toCleanSummary(FOLDER, [PHOTO, PLAN]);

      expect(summary).toBe('Cleaned 2 items → Clean Files');
    });

    it('should name the items it skipped', () => {
      const summary = toCleanSummary(FOLDER, [PHOTO, ALBUM]);

      expect(summary).toBe('Cleaned 1 item → Clean Files - skipped Album');
    });

    it('should not name a folder when nothing was cleaned', () => {
      const summary = toCleanSummary(FOLDER, [ALBUM]);

      expect(summary).toBe('Nothing cleaned - skipped Album');
    });

    it('should name a file it could not clean apart from the skipped ones, so a missing copy is not read as cleaned', () => {
      const summary = toCleanSummary(FOLDER, [PHOTO, ALBUM, LOCKED]);

      expect(summary).toBe("Cleaned 1 item → Clean Files - skipped Album - couldn't clean locked.pdf");
    });

    it('should not report a clean folder when every file failed', () => {
      const summary = toCleanSummary(FOLDER, [LOCKED]);

      expect(summary).toBe("Nothing cleaned - couldn't clean locked.pdf");
    });
  });
});
