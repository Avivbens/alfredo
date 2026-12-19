import { minutesToMilliseconds, secondsToMilliseconds } from 'date-fns';

export const FINDER_BUNDLE_ID = 'com.apple.finder';

export const DESKTOP_SPACE_TYPE = 0;
export const FULL_SCREEN_SPACE_TYPE = 4;

export const SPACE_POLL_ATTEMPTS = 80;
export const SPACE_POLL_INTERVAL_MS = secondsToMilliseconds(0.025);

export const RETURN_TARGET_KEY = 'return-target';
export const RETURN_TARGET_TTL_MS = minutesToMilliseconds(30);
