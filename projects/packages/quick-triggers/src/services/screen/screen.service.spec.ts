import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScreenState } from '../../models/screen-state.schema';
import { READ_SCREEN_STATE_SCRIPT } from './screen.script';
import { isDesktopSpace, isFullScreenSpace, readScreenState } from './screen.service';

/** Mocked because CI runs on Linux, which has no osascript */
const { runAppleScript } = vi.hoisted(() => ({ runAppleScript: vi.fn() }));
vi.mock('@alfredo/run-applescript', () => ({ runAppleScript }));

/** Trimmed from `CGSCopyManagedDisplaySpaces` on macOS 27.2: one display, the desktop Space and two full-screen Spaces */
const ONE_DISPLAY = [
  {
    'Display Identifier': 'DISPLAY-1',
    'Current Space': { id64: 314, type: 4 },
    Spaces: [
      { id64: 1, type: 0 },
      { id64: 296, type: 4 },
      { id64: 314, type: 4 },
    ],
  },
];

const TWO_DISPLAYS = [
  ...ONE_DISPLAY,
  { 'Display Identifier': 'DISPLAY-2', 'Current Space': { id64: 7, type: 0 }, Spaces: [{ id64: 7, type: 0 }] },
];

function runWithBridge(activeSpaceId: string, displays: unknown, frontAppId: string | undefined): unknown {
  const bridge = {
    CGSMainConnectionID: () => 1,
    CGSGetActiveSpace: () => activeSpaceId,
    CGSCopyManagedDisplaySpaces: () => displays,
    NSWorkspace: { sharedWorkspace: { frontmostApplication: { bundleIdentifier: { js: frontAppId } } } },
  };
  const objC = { import: vi.fn(), bindFunction: vi.fn(), deepUnwrap: (value: unknown) => value };
  const argv: string[] = [];
  const script = `${READ_SCREEN_STATE_SCRIPT}\nreturn run(argv);`;

  const output = new Function('$', 'ObjC', 'argv', script)(bridge, objC, argv);

  return JSON.parse(output);
}

describe('screen.service', () => {
  beforeEach(() => {
    runAppleScript.mockReset();
  });

  describe('READ_SCREEN_STATE_SCRIPT', () => {
    it('should report the type of the active Space, which the bridge hands over as a string id', () => {
      const state = runWithBridge('314', ONE_DISPLAY, 'com.microsoft.VSCode');

      expect(state).toEqual({ frontAppId: 'com.microsoft.VSCode', spaceType: 4 });
    });

    it('should find the active Space on any display', () => {
      const state = runWithBridge('7', TWO_DISPLAYS, 'com.apple.finder');

      expect(state).toEqual({ frontAppId: 'com.apple.finder', spaceType: 0 });
    });

    it('should report no app and no type when neither is known', () => {
      const state = runWithBridge('999', ONE_DISPLAY, undefined);

      expect(state).toEqual({ frontAppId: null, spaceType: null });
    });
  });

  describe('readScreenState', () => {
    it('should parse the state that the script prints', async () => {
      runAppleScript.mockResolvedValueOnce('{"frontAppId":"com.google.Chrome","spaceType":4}');

      const state = await readScreenState();

      expect(runAppleScript).toHaveBeenCalledWith(READ_SCREEN_STATE_SCRIPT, { language: 'JavaScript' });
      expect(state).toEqual({ frontAppId: 'com.google.Chrome', spaceType: 4 });
    });

    it('should reject output that is not a screen state', async () => {
      runAppleScript.mockResolvedValueOnce('{"spaceType":"full"}');

      await expect(readScreenState()).rejects.toThrow();
    });
  });

  describe('isFullScreenSpace and isDesktopSpace', () => {
    it.each<[ScreenState, boolean, boolean]>([
      [{ frontAppId: 'com.google.Chrome', spaceType: 4 }, true, false],
      [{ frontAppId: 'com.apple.finder', spaceType: 0 }, false, true],
      [{ frontAppId: null, spaceType: null }, false, false],
    ])('should read %j as full screen %s and desktop %s', (state, fullScreen, desktop) => {
      expect(isFullScreenSpace(state)).toBe(fullScreen);
      expect(isDesktopSpace(state)).toBe(desktop);
    });
  });
});
