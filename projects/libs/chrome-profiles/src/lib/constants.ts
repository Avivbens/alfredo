import { homedir } from 'node:os';
import { join } from 'node:path';

export const CHROME_DATA_DIR = join(homedir(), 'Library', 'Application Support', 'Google', 'Chrome');
export const LOCAL_STATE_FILE = 'Local State';
export const PROFILE_PICTURE_FILE = 'Google Profile Picture.png';

/** Chrome writes this in place of a domain for a personal Google account. */
export const NO_HOSTED_DOMAIN = 'NO_HOSTED_DOMAIN';
