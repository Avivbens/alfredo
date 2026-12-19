import type { AlfredListItem } from 'fast-alfred';
import { FastAlfred } from 'fast-alfred';
import { registerUpdater } from '@alfredo/updater';
import { SettingsSchema } from '../models/settings.schema';
import { loadBookmarks } from '../services/fetch-bookmarks';
import { searchBookmarks } from '../services/search.service';

(async () => {
  const alfredClient = new FastAlfred();
  alfredClient.updates(registerUpdater('search-bookmark'));

  const { profiles, sliceAmount, fuzzyThreshold } = alfredClient.env.parse(SettingsSchema);

  try {
    const bookmarks = await loadBookmarks(alfredClient.cache, profiles);
    const filteredBookmarks = await searchBookmarks(bookmarks, alfredClient.input, sliceAmount, fuzzyThreshold);

    const items: AlfredListItem[] = filteredBookmarks.map(({ name, url, profile, profileName }) => {
      const subtitle = `[${profileName}] - ${url}`;
      /** The uid keeps the profile folder, so a profile name change does not reset Alfred's learned order. */
      const uid = `[${profile}] - ${url}`;

      return {
        title: name,
        subtitle,
        arg: JSON.stringify({ url, profile }),
        mods: {
          cmd: {
            subtitle: `Open in Incognito Mode`,
            arg: JSON.stringify({ url, profile, incognito: true }),
          },
        },
        uid,
      };
    });

    const sliced = items.slice(0, sliceAmount);

    alfredClient.output({ items: sliced });
  } catch (error) {
    alfredClient.error(error);
  }
})();
