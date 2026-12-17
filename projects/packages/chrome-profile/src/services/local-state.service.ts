import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CHROME_DATA_DIR, LOCAL_STATE_FILE, NO_HOSTED_DOMAIN, PROFILE_PICTURE_FILE } from '../config/constants';
import type { ChromeProfile } from '../models/chrome-profile.model';
import { type ProfileInfo, localStateSchema } from '../models/local-state.model';

async function isReachable(path: string): Promise<boolean> {
  try {
    await access(path);

    return true;
  } catch {
    return false;
  }
}

/** Chrome saves a picture only for a profile signed in to a Google account. */
async function getPicturePath(chromeDir: string, directory: string): Promise<string | null> {
  const path = join(chromeDir, directory, PROFILE_PICTURE_FILE);
  const reachable = await isReachable(path);

  return reachable ? path : null;
}

async function toChromeProfile(chromeDir: string, directory: string, info: ProfileInfo): Promise<ChromeProfile> {
  const { name, gaia_name, user_name, hosted_domain, active_time } = info;
  const organization = hosted_domain === NO_HOSTED_DOMAIN ? '' : hosted_domain;
  const picturePath = await getPicturePath(chromeDir, directory);

  return {
    directory,
    name,
    accountName: gaia_name,
    email: user_name,
    organization,
    lastActive: active_time,
    picturePath,
  };
}

export async function getProfiles(chromeDir: string = CHROME_DATA_DIR): Promise<ChromeProfile[]> {
  const raw = await readFile(join(chromeDir, LOCAL_STATE_FILE), 'utf8');
  const localState = localStateSchema.parse(JSON.parse(raw));
  const entries = Object.entries(localState.profile.info_cache);
  const profiles = await Promise.all(entries.map(([directory, info]) => toChromeProfile(chromeDir, directory, info)));

  return profiles.sort((first, second) => second.lastActive - first.lastActive);
}
