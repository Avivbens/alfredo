import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DockNotification } from '../common/dock-notification.enum';
import { sendDockNotification } from './dock/dock.service';
import { readScreenState } from './screen.service';
import { showDesktop } from './show-desktop.service';
import { leaveFullScreenSpace } from './space.service';

vi.mock('./dock/dock.service', () => ({ sendDockNotification: vi.fn() }));
vi.mock('./space.service', () => ({ leaveFullScreenSpace: vi.fn() }));
vi.mock('./screen.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./screen.service')>()),
  readScreenState: vi.fn(),
}));

describe('show-desktop.service', () => {
  beforeEach(() => {
    vi.mocked(sendDockNotification).mockReset();
    vi.mocked(leaveFullScreenSpace).mockReset();
    vi.mocked(readScreenState).mockReset();
  });

  describe('showDesktop', () => {
    it('should leave a full-screen Space before it shows the desktop, which a full-screen Space does not have', async () => {
      vi.mocked(readScreenState).mockResolvedValueOnce({ frontAppId: 'com.google.Chrome', spaceType: 4 });

      await showDesktop();

      expect(leaveFullScreenSpace).toHaveBeenCalledOnce();
      expect(sendDockNotification).toHaveBeenCalledWith(DockNotification.SHOW_DESKTOP);
      expect(vi.mocked(leaveFullScreenSpace).mock.invocationCallOrder[0]).toBeLessThan(
        vi.mocked(sendDockNotification).mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('should only toggle Show Desktop on a desktop Space', async () => {
      vi.mocked(readScreenState).mockResolvedValueOnce({ frontAppId: 'com.apple.Safari', spaceType: 0 });

      await showDesktop();

      expect(leaveFullScreenSpace).not.toHaveBeenCalled();
      expect(sendDockNotification).toHaveBeenCalledWith(DockNotification.SHOW_DESKTOP);
    });
  });
});
