import { hoursToMilliseconds } from 'date-fns';

export const PROFILES_CACHE_KEY = 'chrome-profiles';
export const PROFILES_CACHE_TTL = hoursToMilliseconds(24);

export const CHROME_APP_NAME = 'Google Chrome';
export const INCOGNITO_FLAG = '--incognito';
