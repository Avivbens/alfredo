import { setTimeout as delay } from 'node:timers/promises';
import { FINDER_BUNDLE_ID, SPACE_POLL_ATTEMPTS, SPACE_POLL_INTERVAL_MS } from '../../config/constants';
import { activateIfRunning } from '../app/app.service';
import { isDesktopSpace, readScreenState } from '../screen/screen.service';

/** Finder owns the desktop, which only desktop Spaces have, so bringing Finder to the front moves macOS off a full-screen Space */
export async function leaveFullScreenSpace(): Promise<void> {
  await activateIfRunning(FINDER_BUNDLE_ID);
  await waitForDesktopSpace();
}

/** Show Desktop sent while the Space switch still animates is lost */
async function waitForDesktopSpace(): Promise<void> {
  for (let attempt = 1; attempt <= SPACE_POLL_ATTEMPTS; attempt++) {
    const state = await readScreenState();
    if (isDesktopSpace(state)) {
      return;
    }

    await delay(SPACE_POLL_INTERVAL_MS);
  }

  throw new Error('macOS did not leave the full-screen Space');
}
