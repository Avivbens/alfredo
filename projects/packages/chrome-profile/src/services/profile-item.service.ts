import type { AlfredListItem } from 'fast-alfred';
import type { ChromeProfile } from '../models/chrome-profile.model';
import { encodeOpenProfile } from '../models/open-profile.model';

const SUBTITLE_SEPARATOR = ' · ';

function toSubtitle({ email, directory }: ChromeProfile): string {
  const parts = [email, directory].filter((part) => part.length > 0);

  return parts.join(SUBTITLE_SEPARATOR);
}

/** The uid lets Alfred learn which profiles get picked and float them up. */
export function toProfileItem(profile: ChromeProfile): AlfredListItem {
  const { directory, name, picturePath } = profile;
  const subtitle = toSubtitle(profile);
  const arg = encodeOpenProfile({ directory, incognito: false });
  const incognitoArg = encodeOpenProfile({ directory, incognito: true });
  const item: AlfredListItem = {
    uid: directory,
    title: name,
    subtitle,
    arg,
    mods: {
      cmd: { subtitle: `Open ${name} in incognito`, arg: incognitoArg },
    },
  };
  if (picturePath === null) {
    return item;
  }

  return { ...item, icon: { path: picturePath } };
}
