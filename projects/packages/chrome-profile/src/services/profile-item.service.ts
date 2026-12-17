import type { AlfredListItem } from 'fast-alfred';
import type { ChromeProfile } from '../models/chrome-profile.model';

const SUBTITLE_SEPARATOR = ' · ';

function toSubtitle({ email, directory }: ChromeProfile): string {
  const parts = [email, directory].filter((part) => part.length > 0);

  return parts.join(SUBTITLE_SEPARATOR);
}

/** The uid lets Alfred learn which profiles get picked and float them up. */
export function toProfileItem(profile: ChromeProfile): AlfredListItem {
  const subtitle = toSubtitle(profile);
  const item: AlfredListItem = {
    uid: profile.directory,
    title: profile.name,
    subtitle,
    arg: profile.directory,
  };
  if (profile.picturePath === null) {
    return item;
  }

  return { ...item, icon: { path: profile.picturePath } };
}
