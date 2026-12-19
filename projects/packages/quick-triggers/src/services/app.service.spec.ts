import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIVATE_RUNNING_APP_SCRIPT } from './app.script';
import { activateIfRunning } from './app.service';

/** Mocked because CI runs on Linux, which has no osascript */
const { runAppleScript } = vi.hoisted(() => ({ runAppleScript: vi.fn() }));
vi.mock('@alfredo/run-applescript', () => ({ runAppleScript }));

function runWithApp(running: boolean) {
  const activate = vi.fn();
  const application = vi.fn<(appId: string) => unknown>(() => ({ running: () => running, activate }));
  const argv = ['com.microsoft.VSCode'];
  const script = `${ACTIVATE_RUNNING_APP_SCRIPT}\nreturn run(argv);`;

  new Function('Application', 'argv', script)(application, argv);

  return { activate, appId: application.mock.calls[0]?.[0] };
}

describe('app.service', () => {
  beforeEach(() => {
    runAppleScript.mockReset();
  });

  describe('ACTIVATE_RUNNING_APP_SCRIPT', () => {
    it('should bring a running app to the front', () => {
      const { activate, appId } = runWithApp(true);

      expect(appId).toBe('com.microsoft.VSCode');
      expect(activate).toHaveBeenCalledOnce();
    });

    it('should leave an app that quit closed, rather than launch it again', () => {
      const { activate } = runWithApp(false);

      expect(activate).not.toHaveBeenCalled();
    });
  });

  describe('activateIfRunning', () => {
    it('should hand the bundle id to the script as an argument', async () => {
      await activateIfRunning('com.microsoft.VSCode');

      expect(runAppleScript).toHaveBeenCalledWith(ACTIVATE_RUNNING_APP_SCRIPT, {
        language: 'JavaScript',
        args: ['com.microsoft.VSCode'],
      });
    });
  });
});
