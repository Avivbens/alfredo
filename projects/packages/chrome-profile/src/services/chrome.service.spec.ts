import { describe, expect, it, vi } from 'vitest';
import { $ } from 'zurk';
import { openProfile } from './chrome.service';

vi.mock('zurk', () => ({ $: vi.fn() }));

describe('chrome.service', () => {
  describe('openProfile', () => {
    it('should open Chrome in the profile folder', async () => {
      await openProfile({ directory: 'Profile 4', incognito: false });

      expect($).toHaveBeenCalledWith(['open -na ', ' --args ', ''], 'Google Chrome', ['--profile-directory=Profile 4']);
    });

    it('should add the incognito flag when asked', async () => {
      await openProfile({ directory: 'Default', incognito: true });

      expect($).toHaveBeenCalledWith(['open -na ', ' --args ', ''], 'Google Chrome', [
        '--profile-directory=Default',
        '--incognito',
      ]);
    });
  });
});
