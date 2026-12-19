import { millisecondsInSecond } from 'date-fns/constants';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DockNotification } from '../../common/dock-notification.enum';
import {
  DESKTOP_SPACE_TYPE,
  FINDER_BUNDLE_ID,
  FULL_SCREEN_SPACE_TYPE,
  RETURN_TARGET_KEY,
  SPACE_POLL_ATTEMPTS,
  SPACE_POLL_INTERVAL_MS,
} from '../../config/constants';
import type { ReturnTarget } from '../../models/return-target.schema';
import type { ShowDesktopInput } from '../../models/show-desktop-input.model';
import type { ShowDesktopStep } from '../../models/show-desktop-step.schema';
import { toMapCache } from '../return-target/cache.mock';
import { SHOW_DESKTOP_SCRIPT } from './show-desktop.script';
import { showDesktop } from './show-desktop.service';

/** Mocked because CI runs on Linux, which has no osascript */
const { runAppleScript } = vi.hoisted(() => ({ runAppleScript: vi.fn() }));
vi.mock('@alfredo/run-applescript', () => ({ runAppleScript }));

const POLL_INTERVAL_SECONDS = SPACE_POLL_INTERVAL_MS / millisecondsInSecond;
const SHOW_DESKTOP_POST = ['post', 'NSString(com.apple.showdesktop.awake)', 0];

const INPUT: ShowDesktopInput = {
  returnAppId: null,
  notification: DockNotification.SHOW_DESKTOP,
  finderAppId: FINDER_BUNDLE_ID,
  desktopSpaceType: DESKTOP_SPACE_TYPE,
  fullScreenSpaceType: FULL_SCREEN_SPACE_TYPE,
  pollAttempts: SPACE_POLL_ATTEMPTS,
  pollIntervalSeconds: POLL_INTERVAL_SECONDS,
};

const VS_CODE_TARGET: ReturnTarget = { appId: 'com.microsoft.VSCode' };

type World = {
  spaceTypes: number[];
  frontAppId: string | undefined;
  runningAppIds: string[];
};

/** The bridge reads one Space type per call and keeps the last one, as macOS does once a Space switch ends */
function toBridge(world: World) {
  const events: unknown[][] = [];
  const spaceTypes = [...world.spaceTypes];

  function nextSpaceType(): number | undefined {
    if (spaceTypes.length > 1) {
      return spaceTypes.shift();
    }

    return spaceTypes[0];
  }

  const bridge = Object.assign((value: string) => `NSString(${value})`, {
    CGSMainConnectionID: () => 1,
    CGSGetActiveSpace: () => '164',
    CGSSpaceGetType: nextSpaceType,
    CoreDockSendNotification: (name: string, flags: number) => events.push(['post', name, flags]),
    NSWorkspace: { sharedWorkspace: { frontmostApplication: { bundleIdentifier: { js: world.frontAppId } } } },
  });
  const objC = { import: (name: string) => events.push(['import', name]), bindFunction: vi.fn() };
  const application = (appId: string) => ({
    running: () => world.runningAppIds.includes(appId),
    activate: () => events.push(['activate', appId]),
  });
  const delay = (seconds: number) => events.push(['delay', seconds]);

  return { globals: [bridge, objC, application, delay], events };
}

function runScript(input: ShowDesktopInput, globals: unknown[]): unknown {
  const argv = [JSON.stringify(input)];
  const script = `${SHOW_DESKTOP_SCRIPT}\nreturn run(argv);`;

  const output = new Function('$', 'ObjC', 'Application', 'delay', 'argv', script)(...globals, argv);

  return JSON.parse(output);
}

describe('show-desktop.service', () => {
  beforeEach(() => {
    runAppleScript.mockReset();
  });

  describe('SHOW_DESKTOP_SCRIPT', () => {
    it.each<[string, number[], string | undefined, string | null, ShowDesktopStep]>([
      [
        'leave a full-screen Space',
        [4, 0],
        'com.google.Chrome',
        null,
        { kind: 'leave-full-screen', frontAppId: 'com.google.Chrome' },
      ],
      [
        'leave a full-screen Space even with an older stored app',
        [4, 0],
        'com.google.Chrome',
        'com.microsoft.VSCode',
        { kind: 'leave-full-screen', frontAppId: 'com.google.Chrome' },
      ],
      [
        'report no app when the full-screen app has no bundle id',
        [4, 0],
        undefined,
        null,
        { kind: 'leave-full-screen', frontAppId: null },
      ],
      [
        'go back while Finder is still in front',
        [0],
        'com.apple.finder',
        'com.microsoft.VSCode',
        { kind: 'return-to-app', appId: 'com.microsoft.VSCode' },
      ],
      ['only toggle once another app was picked', [0], 'com.apple.Safari', 'com.microsoft.VSCode', { kind: 'toggle' }],
      ['only toggle when no full-screen app is stored', [0], 'com.apple.finder', null, { kind: 'toggle' }],
    ])('should %s', (_name, spaceTypes, frontAppId, returnAppId, expected) => {
      const { globals } = toBridge({ spaceTypes, frontAppId, runningAppIds: [FINDER_BUNDLE_ID] });

      const step = runScript({ ...INPUT, returnAppId }, globals);

      expect(step).toEqual(expected);
    });

    it('should show the desktop before it loads AppKit, since the import delays the Dock call', () => {
      const { globals, events } = toBridge({ spaceTypes: [0], frontAppId: 'com.apple.finder', runningAppIds: [] });

      runScript(INPUT, globals);

      expect(events).toEqual([SHOW_DESKTOP_POST]);
    });

    it('should bring Finder to the front, wait for the desktop Space, then show the desktop', () => {
      const world = { spaceTypes: [4, 4, 4, 0], frontAppId: 'com.google.Chrome', runningAppIds: [FINDER_BUNDLE_ID] };
      const { globals, events } = toBridge(world);

      runScript(INPUT, globals);

      expect(events).toEqual([
        ['import', 'AppKit'],
        ['activate', FINDER_BUNDLE_ID],
        ['delay', POLL_INTERVAL_SECONDS],
        ['delay', POLL_INTERVAL_SECONDS],
        SHOW_DESKTOP_POST,
      ]);
    });

    it('should fail after the last attempt, so the debugger shows why the desktop did not show', () => {
      const world = { spaceTypes: [4], frontAppId: 'com.google.Chrome', runningAppIds: [FINDER_BUNDLE_ID] };
      const { globals, events } = toBridge(world);

      expect(() => runScript(INPUT, globals)).toThrow('did not leave the full-screen Space');
      expect(events).not.toContainEqual(SHOW_DESKTOP_POST);
    });

    it('should bring the windows back before it goes back to the full-screen app', () => {
      const world = { spaceTypes: [0], frontAppId: 'com.apple.finder', runningAppIds: ['com.microsoft.VSCode'] };
      const { globals, events } = toBridge(world);

      runScript({ ...INPUT, returnAppId: 'com.microsoft.VSCode' }, globals);

      expect(events).toEqual([['import', 'AppKit'], SHOW_DESKTOP_POST, ['activate', 'com.microsoft.VSCode']]);
    });

    it('should leave an app that quit closed, rather than launch it again', () => {
      const { globals, events } = toBridge({ spaceTypes: [0], frontAppId: 'com.apple.finder', runningAppIds: [] });

      runScript({ ...INPUT, returnAppId: 'com.microsoft.VSCode' }, globals);

      expect(events).toEqual([['import', 'AppKit'], SHOW_DESKTOP_POST]);
    });
  });

  describe('showDesktop', () => {
    it('should hand the stored app and every constant to one script run', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"toggle"}');
      const { cache } = toMapCache({ [RETURN_TARGET_KEY]: VS_CODE_TARGET });

      await showDesktop(cache);

      const expectedInput: ShowDesktopInput = { ...INPUT, returnAppId: 'com.microsoft.VSCode' };
      const expectedJson = JSON.stringify(expectedInput);
      expect(runAppleScript).toHaveBeenCalledOnce();
      expect(runAppleScript).toHaveBeenCalledWith(SHOW_DESKTOP_SCRIPT, {
        language: 'JavaScript',
        args: [expectedJson],
      });
    });

    it('should hand no app to the script when none is stored', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"toggle"}');
      const { cache } = toMapCache();

      const kind = await showDesktop(cache);

      const expectedJson = JSON.stringify(INPUT);
      expect(kind).toBe('toggle');
      expect(runAppleScript).toHaveBeenCalledWith(SHOW_DESKTOP_SCRIPT, {
        language: 'JavaScript',
        args: [expectedJson],
      });
    });

    it('should remember the full-screen app that the script left', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"leave-full-screen","frontAppId":"com.google.Chrome"}');
      const { cache, store } = toMapCache();

      const kind = await showDesktop(cache);

      expect(kind).toBe('leave-full-screen');
      expect(store.get(RETURN_TARGET_KEY)).toEqual({ appId: 'com.google.Chrome' });
    });

    it('should remember nothing when the full-screen app has no bundle id', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"leave-full-screen","frontAppId":null}');
      const { cache, store } = toMapCache();

      await showDesktop(cache);

      expect(store.has(RETURN_TARGET_KEY)).toBe(false);
    });

    it('should forget the stored app, so one full-screen press serves one return at most', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"return-to-app","appId":"com.microsoft.VSCode"}');
      const { cache, store } = toMapCache({ [RETURN_TARGET_KEY]: VS_CODE_TARGET });

      const kind = await showDesktop(cache);

      expect(kind).toBe('return-to-app');
      expect(store.has(RETURN_TARGET_KEY)).toBe(false);
    });

    it('should reject output that is not a step', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"minimize"}');
      const { cache } = toMapCache();

      await expect(showDesktop(cache)).rejects.toThrow();
    });
  });
});
