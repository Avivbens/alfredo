import { beforeEach, describe, expect, it, vi } from 'vitest';
import { removeQuarantine } from './quarantine.service';

/** Mocked because CI runs on Linux, which has no `xattr` */
const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('node:child_process', () => ({ execFile }));

type ExecCallback = (error: Error | null, stdout: string, stderr: string) => void;

function finishWith(error: Error | null): (file: string, args: string[], callback: ExecCallback) => void {
  return (_file, _args, callback) => callback(error, '', '');
}

describe('quarantine.service', () => {
  beforeEach(() => {
    execFile.mockReset();
  });

  describe('removeQuarantine', () => {
    it('should run the system xattr on everything inside the item, since an app is a folder', async () => {
      execFile.mockImplementation(finishWith(null));

      const result = await removeQuarantine('/t/Tool.app');

      expect(result).toEqual({ path: '/t/Tool.app', removed: true });
      expect(execFile).toHaveBeenCalledWith(
        '/usr/bin/xattr',
        ['-dr', 'com.apple.quarantine', '/t/Tool.app'],
        expect.any(Function),
      );
    });

    it('should report an item it cannot change', async () => {
      const failure = new Error('xattr: No such file: /t/gone.txt');
      execFile.mockImplementation(finishWith(failure));

      const result = await removeQuarantine('/t/gone.txt');

      expect(result).toEqual({ path: '/t/gone.txt', removed: false });
    });
  });
});
