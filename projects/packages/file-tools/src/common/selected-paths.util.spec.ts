import { describe, expect, it } from 'vitest';
import { toSelectedPaths } from './selected-paths.util';

describe('selected-paths.util', () => {
  describe('toSelectedPaths', () => {
    it('should split a tab-separated argument and keep separate ones', () => {
      const paths = toSelectedPaths(['/t/a.txt\t/t/b.txt', '/t/c.txt', '']);

      expect(paths).toEqual(['/t/a.txt', '/t/b.txt', '/t/c.txt']);
    });
  });
});
