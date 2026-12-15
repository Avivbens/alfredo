import { describe, expect, it } from 'vitest';
import type { HashedFile } from '../models/checksum-result.model';
import { toChecksumSummary, toChecksumText } from './checksum-text.util';

const REPORT: HashedFile = { kind: 'hashed', path: '/t/Report.txt', hash: 'aa11' };
const IMAGE: HashedFile = { kind: 'hashed', path: '/t/Photos/image.bin', hash: 'bb22' };

describe('checksum-text.util', () => {
  describe('toChecksumText', () => {
    it('should give the bare hash for one file, ready to compare', () => {
      const text = toChecksumText([REPORT]);

      expect(text).toBe('aa11');
    });

    it('should give one shasum line for each of several files', () => {
      const text = toChecksumText([REPORT, IMAGE]);

      expect(text).toBe('aa11  Report.txt\nbb22  image.bin');
    });
  });

  describe('toChecksumSummary', () => {
    it('should name the one file', () => {
      const summary = toChecksumSummary([REPORT], []);

      expect(summary).toBe('Copied the SHA-256 of Report.txt');
    });

    it('should count several files and name the skipped ones', () => {
      const summary = toChecksumSummary([REPORT, IMAGE], ['/t/Photos']);

      expect(summary).toBe('Copied the SHA-256 of 2 items - skipped Photos');
    });

    it('should not claim a copy when nothing was hashed', () => {
      const summary = toChecksumSummary([], ['/t/Photos']);

      expect(summary).toBe("Couldn't read Photos");
    });
  });
});
