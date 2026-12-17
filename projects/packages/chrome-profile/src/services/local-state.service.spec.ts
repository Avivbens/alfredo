import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LOCAL_STATE_FILE, PROFILE_PICTURE_FILE } from '../config/constants';
import { getProfiles } from './local-state.service';

/** The shape of Chrome's `Local State`, with made-up names and emails. */
const LOCAL_STATE = {
  profile: {
    info_cache: {
      Default: {
        active_time: 1765900000.25,
        avatar_icon: 'chrome://theme/IDR_PROFILE_AVATAR_26',
        gaia_name: 'Dana Levi',
        hosted_domain: 'NO_HOSTED_DOMAIN',
        is_using_default_name: false,
        name: 'Private',
        user_name: 'dana.levi@gmail.com',
      },
      'Profile 3': {
        active_time: 1765000000,
        avatar_icon: 'chrome://theme/IDR_PROFILE_AVATAR_12',
        gaia_name: '',
        hosted_domain: '',
        is_using_default_name: false,
        name: 'Freelance',
        user_name: '',
      },
      'Profile 4': {
        active_time: 1765990000.5,
        avatar_icon: 'chrome://theme/IDR_PROFILE_AVATAR_26',
        gaia_name: 'Dana Levi',
        hosted_domain: 'acme.io',
        is_using_default_name: false,
        name: 'Work',
        user_name: 'dana@acme.io',
      },
    },
    last_used: 'Profile 4',
    profiles_order: ['Default', 'Profile 3', 'Profile 4'],
  },
};

describe('local-state.service', () => {
  let chromeDir: string;

  async function writeLocalState(localState: unknown): Promise<void> {
    const content = JSON.stringify(localState);

    await writeFile(join(chromeDir, LOCAL_STATE_FILE), content);
  }

  async function writePicture(directory: string): Promise<void> {
    const profileDir = join(chromeDir, directory);

    await mkdir(profileDir, { recursive: true });
    await writeFile(join(profileDir, PROFILE_PICTURE_FILE), '');
  }

  beforeEach(async () => {
    chromeDir = await mkdtemp(join(tmpdir(), 'chrome-profile-'));
  });

  afterEach(async () => {
    await rm(chromeDir, { recursive: true, force: true });
  });

  describe('getProfiles', () => {
    it('should map each profile, most recently active first', async () => {
      await writeLocalState(LOCAL_STATE);

      const profiles = await getProfiles(chromeDir);

      expect(profiles).toEqual([
        {
          directory: 'Profile 4',
          name: 'Work',
          accountName: 'Dana Levi',
          email: 'dana@acme.io',
          organization: 'acme.io',
          lastActive: 1765990000.5,
          picturePath: null,
        },
        {
          directory: 'Default',
          name: 'Private',
          accountName: 'Dana Levi',
          email: 'dana.levi@gmail.com',
          organization: '',
          lastActive: 1765900000.25,
          picturePath: null,
        },
        {
          directory: 'Profile 3',
          name: 'Freelance',
          accountName: '',
          email: '',
          organization: '',
          lastActive: 1765000000,
          picturePath: null,
        },
      ]);
    });

    it("should drop Chrome's NO_HOSTED_DOMAIN marker, so a personal account has no organization", async () => {
      await writeLocalState(LOCAL_STATE);

      const profiles = await getProfiles(chromeDir);
      const personal = profiles.find(({ directory }) => directory === 'Default');

      expect(personal?.organization).toBe('');
    });

    it('should point at the profile picture only when Chrome saved one', async () => {
      await writeLocalState(LOCAL_STATE);
      await writePicture('Default');

      const profiles = await getProfiles(chromeDir);
      const pictures = profiles.map(({ picturePath }) => picturePath);

      expect(pictures).toEqual([null, join(chromeDir, 'Default', PROFILE_PICTURE_FILE), null]);
    });

    it('should fill the fields Chrome left out with empty values', async () => {
      await writeLocalState({ profile: { info_cache: { Default: { name: 'Person 1' } } } });

      const profiles = await getProfiles(chromeDir);

      expect(profiles).toEqual([
        {
          directory: 'Default',
          name: 'Person 1',
          accountName: '',
          email: '',
          organization: '',
          lastActive: 0,
          picturePath: null,
        },
      ]);
    });

    it('should throw when Chrome has no Local State file', async () => {
      await expect(getProfiles(chromeDir)).rejects.toThrow(/ENOENT/);
    });
  });
});
