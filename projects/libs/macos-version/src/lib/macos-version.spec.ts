import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMacOsMajorVersion } from './macos-version';

const { execFileAsync } = vi.hoisted(() => ({ execFileAsync: vi.fn() }));
vi.mock('node:child_process', () => ({
  execFile: Object.assign(vi.fn(), { [Symbol.for('nodejs.util.promisify.custom')]: execFileAsync }),
}));

describe('macos-version', () => {
  beforeEach(() => {
    execFileAsync.mockReset();
  });

  describe('getMacOsMajorVersion', () => {
    it('should return the major part of the product version', async () => {
      execFileAsync.mockResolvedValue({ stdout: '27.2.1\n' });

      expect(await getMacOsMajorVersion()).toBe(27);
      expect(execFileAsync).toHaveBeenCalledWith('sw_vers', ['-productVersion']);
    });

    it('should reject output that holds no version', async () => {
      execFileAsync.mockResolvedValue({ stdout: '\n' });

      await expect(getMacOsMajorVersion()).rejects.toThrow('Could not read the macOS version');
    });
  });
});
