import { describe, expect, it } from 'vitest';
import { toNamesList } from './names-list.util';

describe('names-list.util', () => {
  describe('toNamesList', () => {
    it('should list the file names without their folders', () => {
      const names = toNamesList(['/t/Tool.app', '/t/docs/notes.txt']);

      expect(names).toBe('Tool.app, notes.txt');
    });
  });
});
