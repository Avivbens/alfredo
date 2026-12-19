import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FINDER_BUNDLE_ID, SPACE_POLL_ATTEMPTS } from '../../config/constants';
import { activateIfRunning } from '../app/app.service';
import { readScreenState } from '../screen/screen.service';
import { leaveFullScreenSpace } from './space.service';

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }));
vi.mock('../app/app.service', () => ({ activateIfRunning: vi.fn() }));
vi.mock('../screen/screen.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../screen/screen.service')>()),
  readScreenState: vi.fn(),
}));

const FULL_SCREEN = { frontAppId: 'com.apple.finder', spaceType: 4 };
const DESKTOP = { frontAppId: 'com.apple.finder', spaceType: 0 };

describe('space.service', () => {
  beforeEach(() => {
    vi.mocked(activateIfRunning).mockReset();
    vi.mocked(readScreenState).mockReset();
  });

  describe('leaveFullScreenSpace', () => {
    it('should bring Finder to the front, since its desktop is only on a desktop Space', async () => {
      vi.mocked(readScreenState).mockResolvedValue(DESKTOP);

      await leaveFullScreenSpace();

      expect(activateIfRunning).toHaveBeenCalledWith(FINDER_BUNDLE_ID);
    });

    it('should wait until the Space switch reaches a desktop Space', async () => {
      vi.mocked(readScreenState)
        .mockResolvedValueOnce(FULL_SCREEN)
        .mockResolvedValueOnce(FULL_SCREEN)
        .mockResolvedValueOnce(DESKTOP);

      await leaveFullScreenSpace();

      expect(readScreenState).toHaveBeenCalledTimes(3);
    });

    it('should fail after the last attempt, so the debugger shows why the desktop did not show', async () => {
      vi.mocked(readScreenState).mockResolvedValue(FULL_SCREEN);

      await expect(leaveFullScreenSpace()).rejects.toThrow('did not leave the full-screen Space');
      expect(readScreenState).toHaveBeenCalledTimes(SPACE_POLL_ATTEMPTS);
    });
  });
});
