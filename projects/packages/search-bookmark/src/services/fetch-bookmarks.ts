import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { type Cache, loadCached } from '@alfredo/cache';
import { CHROME_DATA_DIR, getProfiles } from '@alfredo/chrome-profiles';
import { CACHE_BOOKMARKS_KEY, CACHE_TTL } from '../common/constants';
import { IBookmark, IUIBookmark, Type, iBookmarkResSchema, iUIBookmarkSchema } from '../models/bookmark.schema';

/**
 * Managed / signed-in Chrome profiles keep their bookmarks in `AccountBookmarks`
 * while the local `Bookmarks` file stays empty, so we read both and merge them.
 */
const BOOKMARK_FILES = ['Bookmarks', 'AccountBookmarks'];

const bookmarkPaths = (chromeDir: string, profile: string): string[] =>
  BOOKMARK_FILES.map((file) => join(chromeDir, profile, file));

type BookmarkOwner = Pick<IUIBookmark, 'profile' | 'profileName'>;

/** An unreadable `Local State` must not break the bookmark search, so the profile folder stands in for its name. */
async function getProfileNames(chromeDir: string): Promise<Map<string, string>> {
  try {
    const profiles = await getProfiles(chromeDir);
    const entries = profiles.map(({ directory, name }): [string, string] => [directory, name]);

    return new Map(entries);
  } catch {
    return new Map();
  }
}

export async function getBookmarks(profiles: string[], chromeDir: string = CHROME_DATA_DIR): Promise<IUIBookmark[]> {
  const names = await getProfileNames(chromeDir);
  const targets = profiles.flatMap((profile) => bookmarkPaths(chromeDir, profile).map((path) => ({ profile, path })));

  const data = await Promise.all(
    targets.map(async ({ profile, path }) => {
      const payload: string | null = await readFile(path, 'utf8').catch(() => null);
      return { profile, payload };
    }),
  );

  return data.flatMap(({ payload, profile }) => {
    if (!payload) {
      return [];
    }

    const parsed = iBookmarkResSchema.safeParse(JSON.parse(payload));
    if (!parsed.success) {
      return [];
    }

    const owner: BookmarkOwner = { profile, profileName: names.get(profile) ?? profile };
    const { roots } = parsed.data;
    return [
      ...recursivelyFlatBookmarks(roots.bookmark_bar?.children ?? [], owner),
      ...recursivelyFlatBookmarks(roots.other?.children ?? [], owner),
    ];
  });
}

export function loadBookmarks(cache: Cache, profiles: string[]): Promise<IUIBookmark[]> {
  return loadCached(
    cache,
    CACHE_BOOKMARKS_KEY,
    CACHE_TTL,
    z.array(iUIBookmarkSchema),
    () => getBookmarks(profiles),
    (found) => found.length > 0,
  );
}

function recursivelyFlatBookmarks(bookmarks: IBookmark[], owner: BookmarkOwner, prefix = ''): IUIBookmark[] {
  const flatBookmarks: IUIBookmark[] = [];
  bookmarks.forEach(({ name, url, type, children }: IBookmark) => {
    if (type === Type.Folder) {
      flatBookmarks.push(...recursivelyFlatBookmarks(children ?? [], owner, `${prefix}${name} > `));
    } else {
      flatBookmarks.push({
        name: `${prefix}${name}`,
        url: url ?? '',
        type,
        ...owner,
      });
    }
  });

  return flatBookmarks;
}
