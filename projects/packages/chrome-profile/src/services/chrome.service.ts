import { $ } from 'zurk';
import { CHROME_APP_NAME, INCOGNITO_FLAG } from '../config/constants';
import type { OpenProfile } from '../models/open-profile.model';

function toChromeArgs({ directory, incognito }: OpenProfile): string[] {
  const profileFlag = `--profile-directory=${directory}`;
  if (!incognito) {
    return [profileFlag];
  }

  return [profileFlag, INCOGNITO_FLAG];
}

/** Without `-n`, macOS drops `--args` while Chrome runs; a new process passes them on to the running Chrome. */
export async function openProfile(request: OpenProfile): Promise<void> {
  const args = toChromeArgs(request);

  await $`open -na ${CHROME_APP_NAME} --args ${args}`;
}
