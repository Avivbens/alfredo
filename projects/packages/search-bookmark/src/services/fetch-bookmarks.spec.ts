import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type IBookmarkRes, Type } from '../models/bookmark.schema';
import { getBookmarks } from './fetch-bookmarks';

/** The shape of Chrome's `Local State`, trimmed to the profile names, with made-up names. */
const LOCAL_STATE = {
  profile: {
    info_cache: {
      Default: { name: 'Private' },
      'Profile 4': { name: 'Work' },
    },
  },
};

function buildBookmarksFile(name: string, url: string): IBookmarkRes {
  return {
    roots: {
      bookmark_bar: { name: 'Bookmarks bar', type: Type.Folder, children: [{ name, type: Type.URL, url }] },
    },
  };
}

describe('fetch-bookmarks', () => {
  let chromeDir: string;

  async function writeLocalState(): Promise<void> {
    const content = JSON.stringify(LOCAL_STATE);

    await writeFile(join(chromeDir, 'Local State'), content);
  }

  async function writeBookmarks(profile: string, file: string, bookmarks: IBookmarkRes): Promise<void> {
    const profileDir = join(chromeDir, profile);
    const content = JSON.stringify(bookmarks);

    await mkdir(profileDir, { recursive: true });
    await writeFile(join(profileDir, file), content);
  }

  beforeEach(async () => {
    chromeDir = await mkdtemp(join(tmpdir(), 'search-bookmark-'));
  });

  afterEach(async () => {
    await rm(chromeDir, { recursive: true, force: true });
  });

  describe('getBookmarks', () => {
    it('should name each bookmark after its Chrome profile', async () => {
      await writeLocalState();
      await writeBookmarks('Profile 4', 'Bookmarks', buildBookmarksFile('Jira', 'https://acme.atlassian.net'));

      const bookmarks = await getBookmarks(['Profile 4'], chromeDir);

      expect(bookmarks).toEqual([
        { name: 'Jira', url: 'https://acme.atlassian.net', type: Type.URL, profile: 'Profile 4', profileName: 'Work' },
      ]);
    });

    it('should show the profile folder when Chrome has no Local State, so the bookmarks still show', async () => {
      await writeBookmarks('Profile 4', 'Bookmarks', buildBookmarksFile('Jira', 'https://acme.atlassian.net'));

      const bookmarks = await getBookmarks(['Profile 4'], chromeDir);
      const names = bookmarks.map(({ profileName }) => profileName);

      expect(names).toEqual(['Profile 4']);
    });

    it('should merge the local and account bookmarks, since a signed-in profile keeps its own in AccountBookmarks', async () => {
      await writeLocalState();
      await writeBookmarks('Default', 'Bookmarks', buildBookmarksFile('Local', 'https://local.example'));
      await writeBookmarks('Default', 'AccountBookmarks', buildBookmarksFile('Account', 'https://account.example'));

      const bookmarks = await getBookmarks(['Default'], chromeDir);
      const titles = bookmarks.map(({ name }) => name);

      expect(titles).toEqual(['Local', 'Account']);
    });
  });
});
