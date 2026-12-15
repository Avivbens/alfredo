import { describe, expect, it } from 'vitest';
import { toNamesList, toNamesNote } from './names-list.util';

describe('names-list.util', () => {
  describe('toNamesList', () => {
    it('should list the file names without their folders', () => {
      const names = toNamesList(['/t/Tool.app', '/t/docs/notes.txt']);

      expect(names).toBe('Tool.app, notes.txt');
    });
  });

  describe('toNamesNote', () => {
    it('should put the label before the names', () => {
      const note = toNamesNote('skipped', ['/t/Album', '/t/notes.txt']);

      expect(note).toEqual(['skipped Album, notes.txt']);
    });

    it('should give no note for an empty list, so a summary has no label without names', () => {
      const note = toNamesNote('skipped', []);

      expect(note).toEqual([]);
    });
  });
});
