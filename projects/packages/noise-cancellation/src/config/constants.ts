import { AlternateMode } from '../models/alternate-mode.model';

export const DEFAULT_ALTERNATE_MODE = AlternateMode.ADAPTIVE;

export const SOUND_MENU_IDENTIFIER = 'com.apple.menuextra.sound';

/**
 * Control Center occasionally tears down its window mid-read, which surfaces as an
 * `Invalid index` AppleScript error. Re-running the whole interaction clears it.
 */
export const TOGGLE_ATTEMPTS = 3;
export const RETRY_DELAY_MS = 400;
