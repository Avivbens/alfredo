import { describe, expect, it, vi } from 'vitest';
import { getMacOsMajorVersion } from '@alfredo/macos-version';
import { getControlCenter } from './control-center';

vi.mock('@alfredo/macos-version', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@alfredo/macos-version')>()),
  getMacOsMajorVersion: vi.fn(),
}));

const HANDLER_NAMES = ['findByIdentifier', 'pressMenuBarItem', 'openModule', 'closePanel'];

describe('control-center', () => {
  describe('getControlCenter', () => {
    it.each([
      { majorVersion: 26, menuBarOwner: 'menu bar 1 of application process "ControlCenter"' },
      { majorVersion: 27, menuBarOwner: 'application process "MenuBarAgent"' },
    ])('should look for the menu bar in its owner on macOS $majorVersion', async ({ majorVersion, menuBarOwner }) => {
      vi.mocked(getMacOsMajorVersion).mockResolvedValue(majorVersion);

      const { handlers } = await getControlCenter();

      expect(handlers).toContain(menuBarOwner);
    });

    it.each([26, 27])(
      'should define every handler on macOS %i, since the workflow scripts call them on all versions',
      async (majorVersion) => {
        vi.mocked(getMacOsMajorVersion).mockResolvedValue(majorVersion);

        const { handlers } = await getControlCenter();

        for (const name of HANDLER_NAMES) {
          expect(handlers).toContain(`on ${name}(`);
        }
      },
    );
  });
});
