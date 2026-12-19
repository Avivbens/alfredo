import { runAppleScript } from '@alfredo/run-applescript';
import { DESKTOP_SPACE_TYPE, FULL_SCREEN_SPACE_TYPE } from '../../config/constants';
import { screenStateSchema } from '../../models/screen-state.schema';
import type { ScreenState } from '../../models/screen-state.schema';
import { READ_SCREEN_STATE_SCRIPT } from './screen.script';

export async function readScreenState(): Promise<ScreenState> {
  const raw = await runAppleScript(READ_SCREEN_STATE_SCRIPT, { language: 'JavaScript' });

  return screenStateSchema.parse(JSON.parse(raw));
}

export function isFullScreenSpace(state: ScreenState): boolean {
  return state.spaceType === FULL_SCREEN_SPACE_TYPE;
}

export function isDesktopSpace(state: ScreenState): boolean {
  return state.spaceType === DESKTOP_SPACE_TYPE;
}
