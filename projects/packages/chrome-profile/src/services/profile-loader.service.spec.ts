import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProfiles } from '@alfredo/chrome-profiles';
import { PROFILES_CACHE_KEY, PROFILES_CACHE_TTL } from '../config/constants';
import { toMapCache } from './cache.mock';
import { findProfiles } from './profile-loader.service';
import { PROFILES, WORK } from './profiles.mock';

vi.mock('@alfredo/chrome-profiles', async (importOriginal) => {
  const original = await importOriginal<typeof import('@alfredo/chrome-profiles')>();

  return { ...original, getProfiles: vi.fn() };
});

const SEARCH = { limit: 10, threshold: 0.4 };

describe('profile-loader.service', () => {
  beforeEach(() => {
    vi.mocked(getProfiles).mockResolvedValue(PROFILES);
  });

  describe('findProfiles', () => {
    it('should read Chrome once, then serve every profile from the cache', async () => {
      const { cache, fake } = toMapCache();

      await findProfiles(cache, '', SEARCH);
      const found = await findProfiles(cache, '', SEARCH);

      expect(found).toEqual({ profiles: PROFILES, issues: [] });
      expect(getProfiles).toHaveBeenCalledTimes(1);
      expect(fake.setWithTTL).toHaveBeenCalledWith(PROFILES_CACHE_KEY, PROFILES, { maxAge: PROFILES_CACHE_TTL });
    });

    it('should report an empty list and keep it out of the cache, so a new profile shows on the next run', async () => {
      vi.mocked(getProfiles).mockResolvedValue([]);
      const { cache, fake } = toMapCache();

      const found = await findProfiles(cache, '', SEARCH);

      expect(found).toEqual({ profiles: [], issues: [{ kind: 'no-profiles' }] });
      expect(fake.setWithTTL).not.toHaveBeenCalled();
    });

    it('should match from the cache without reading Chrome again', async () => {
      const { cache } = toMapCache({ [PROFILES_CACHE_KEY]: PROFILES });

      const found = await findProfiles(cache, 'work', SEARCH);

      expect(found.profiles[0]).toEqual(WORK);
      expect(getProfiles).not.toHaveBeenCalled();
    });

    it('should read Chrome again when no cached profile contains the text, so a renamed profile shows up', async () => {
      const renamed = { ...WORK, name: 'Office' };
      vi.mocked(getProfiles).mockResolvedValue([renamed]);
      const { cache, store } = toMapCache({ [PROFILES_CACHE_KEY]: PROFILES });

      const found = await findProfiles(cache, 'office', SEARCH);

      expect(found).toEqual({ profiles: [renamed], issues: [] });
      expect(store.get(PROFILES_CACHE_KEY)).toEqual([renamed]);
    });

    it('should report the search when the fresh read misses too', async () => {
      const { cache } = toMapCache({ [PROFILES_CACHE_KEY]: PROFILES });

      const found = await findProfiles(cache, 'zzzz', SEARCH);

      expect(found).toEqual({ profiles: [], issues: [{ kind: 'no-match', term: 'zzzz' }] });
      expect(getProfiles).toHaveBeenCalledTimes(1);
    });

    it('should turn a failed read into one issue, without a second read', async () => {
      vi.mocked(getProfiles).mockRejectedValue(new Error('EACCES'));
      const { cache } = toMapCache();

      const found = await findProfiles(cache, 'work', SEARCH);

      expect(found).toEqual({ profiles: [], issues: [{ kind: 'local-state-unreadable', message: 'EACCES' }] });
      expect(getProfiles).toHaveBeenCalledTimes(1);
    });
  });
});
