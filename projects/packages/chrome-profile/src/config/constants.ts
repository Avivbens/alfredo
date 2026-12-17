import { hoursToMilliseconds } from 'date-fns';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const CHROME_DATA_DIR = join(homedir(), 'Library', 'Application Support', 'Google', 'Chrome');
export const LOCAL_STATE_FILE = 'Local State';
export const PROFILE_PICTURE_FILE = 'Google Profile Picture.png';

/** Chrome writes this in place of a domain for a personal Google account. */
export const NO_HOSTED_DOMAIN = 'NO_HOSTED_DOMAIN';

export const PROFILES_CACHE_KEY = 'chrome-profiles';
export const PROFILES_CACHE_TTL = hoursToMilliseconds(24);

export const CHROME_APP_NAME = 'Google Chrome';
export const INCOGNITO_FLAG = '--incognito';
