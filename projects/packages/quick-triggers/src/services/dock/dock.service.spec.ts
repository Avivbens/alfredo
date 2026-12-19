import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DockNotification } from '../../common/dock-notification.enum';
import { POST_DOCK_NOTIFICATION_SCRIPT } from './dock.script';
import { sendDockNotification } from './dock.service';

/** Mocked because CI runs on Linux, which has no osascript */
const { runAppleScript } = vi.hoisted(() => ({ runAppleScript: vi.fn() }));
vi.mock('@alfredo/run-applescript', () => ({ runAppleScript }));

function runWithBridge(argv: string[]): unknown[] {
  const posted: unknown[] = [];
  const bridge = Object.assign((value: string) => `NSString(${value})`, {
    CoreDockSendNotification: (name: string, flags: number) => posted.push([name, flags]),
  });
  const objC = { import: vi.fn(), bindFunction: vi.fn() };
  const script = `${POST_DOCK_NOTIFICATION_SCRIPT}\nreturn run(argv);`;

  new Function('$', 'ObjC', 'argv', script)(bridge, objC, argv);

  return posted;
}

describe('dock.service', () => {
  beforeEach(() => {
    runAppleScript.mockReset();
  });

  describe('POST_DOCK_NOTIFICATION_SCRIPT', () => {
    it('should post the notification name that it gets as its first argument', () => {
      const posted = runWithBridge(['com.apple.showdesktop.awake']);

      expect(posted).toEqual([['NSString(com.apple.showdesktop.awake)', 0]]);
    });
  });

  describe('sendDockNotification', () => {
    it('should hand the notification name to the script as an argument', async () => {
      await sendDockNotification(DockNotification.SHOW_DESKTOP);

      expect(runAppleScript).toHaveBeenCalledWith(POST_DOCK_NOTIFICATION_SCRIPT, {
        language: 'JavaScript',
        args: ['com.apple.showdesktop.awake'],
      });
    });
  });
});
