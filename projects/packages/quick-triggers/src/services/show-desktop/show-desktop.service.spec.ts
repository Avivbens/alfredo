import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DockNotification } from '../../common/dock-notification.enum';
import { RETURN_TARGET_KEY } from '../../config/constants';
import type { ReturnTarget } from '../../models/return-target.schema';
import type { ScreenState } from '../../models/screen-state.schema';
import type { ShowDesktopStep } from '../../models/show-desktop-step.model';
import { activateIfRunning } from '../app/app.service';
import { sendDockNotification } from '../dock/dock.service';
import { toMapCache } from '../return-target/cache.mock';
import { readScreenState } from '../screen/screen.service';
import { leaveFullScreenSpace } from '../space/space.service';
import { showDesktop } from './show-desktop.service';

vi.mock('../app/app.service', () => ({ activateIfRunning: vi.fn() }));
vi.mock('../dock/dock.service', () => ({ sendDockNotification: vi.fn() }));
vi.mock('../space/space.service', () => ({ leaveFullScreenSpace: vi.fn() }));
vi.mock('../screen/screen.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../screen/screen.service')>()),
  readScreenState: vi.fn(),
}));

const CHROME_FULL_SCREEN: ScreenState = { frontAppId: 'com.google.Chrome', spaceType: 4 };
const FINDER_ON_DESKTOP: ScreenState = { frontAppId: 'com.apple.finder', spaceType: 0 };
const SAFARI_ON_DESKTOP: ScreenState = { frontAppId: 'com.apple.Safari', spaceType: 0 };
const VS_CODE_TARGET: ReturnTarget = { appId: 'com.microsoft.VSCode' };

function callOrder(mock: { mock: { invocationCallOrder: number[] } }): number {
  return mock.mock.invocationCallOrder[0] ?? 0;
}

describe('show-desktop.service', () => {
  beforeEach(() => {
    vi.mocked(activateIfRunning).mockReset();
    vi.mocked(sendDockNotification).mockReset();
    vi.mocked(leaveFullScreenSpace).mockReset();
    vi.mocked(readScreenState).mockReset();
  });

  describe('showDesktop', () => {
    it.each<[string, ScreenState, ReturnTarget | null, ShowDesktopStep['kind']]>([
      ['leave a full-screen Space', CHROME_FULL_SCREEN, null, 'leave-full-screen'],
      ['leave a full-screen Space even with an older target', CHROME_FULL_SCREEN, VS_CODE_TARGET, 'leave-full-screen'],
      ['go back while Finder is still in front', FINDER_ON_DESKTOP, VS_CODE_TARGET, 'return-to-app'],
      ['only toggle once another app was picked', SAFARI_ON_DESKTOP, VS_CODE_TARGET, 'toggle'],
      ['only toggle when no full-screen app is stored', FINDER_ON_DESKTOP, null, 'toggle'],
    ])('should %s', async (_name, state, returnTarget, kind) => {
      vi.mocked(readScreenState).mockResolvedValueOnce(state);
      const entries = returnTarget === null ? {} : { [RETURN_TARGET_KEY]: returnTarget };
      const { cache } = toMapCache(entries);

      const step = await showDesktop(cache);

      expect(step).toBe(kind);
    });

    it('should remember the full-screen app, leave its Space, then show the desktop', async () => {
      vi.mocked(readScreenState).mockResolvedValueOnce(CHROME_FULL_SCREEN);
      const { cache, store } = toMapCache();

      await showDesktop(cache);

      expect(store.get(RETURN_TARGET_KEY)).toEqual({ appId: 'com.google.Chrome' });
      expect(sendDockNotification).toHaveBeenCalledWith(DockNotification.SHOW_DESKTOP);
      expect(callOrder(vi.mocked(leaveFullScreenSpace))).toBeLessThan(callOrder(vi.mocked(sendDockNotification)));
    });

    it('should remember nothing when the full-screen app has no bundle id', async () => {
      vi.mocked(readScreenState).mockResolvedValueOnce({ frontAppId: null, spaceType: 4 });
      const { cache, store } = toMapCache();

      await showDesktop(cache);

      expect(store.has(RETURN_TARGET_KEY)).toBe(false);
      expect(leaveFullScreenSpace).toHaveBeenCalledOnce();
    });

    it('should bring the windows back before it goes back to the full-screen app', async () => {
      vi.mocked(readScreenState).mockResolvedValueOnce(FINDER_ON_DESKTOP);
      const { cache, store } = toMapCache({ [RETURN_TARGET_KEY]: VS_CODE_TARGET });

      await showDesktop(cache);

      expect(activateIfRunning).toHaveBeenCalledWith('com.microsoft.VSCode');
      expect(callOrder(vi.mocked(sendDockNotification))).toBeLessThan(callOrder(vi.mocked(activateIfRunning)));
      expect(store.has(RETURN_TARGET_KEY)).toBe(false);
    });

    it('should only toggle Show Desktop, and drop a target that no longer applies', async () => {
      vi.mocked(readScreenState).mockResolvedValueOnce(SAFARI_ON_DESKTOP);
      const { cache, store } = toMapCache({ [RETURN_TARGET_KEY]: VS_CODE_TARGET });

      await showDesktop(cache);

      expect(sendDockNotification).toHaveBeenCalledOnce();
      expect(leaveFullScreenSpace).not.toHaveBeenCalled();
      expect(activateIfRunning).not.toHaveBeenCalled();
      expect(store.has(RETURN_TARGET_KEY)).toBe(false);
    });
  });
});
