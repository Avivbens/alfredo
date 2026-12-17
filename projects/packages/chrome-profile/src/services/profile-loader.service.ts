import { type Cache, loadCached } from '@alfredo/cache';
import { toErrorMessage } from '../common/error.util';
import { PROFILES_CACHE_KEY, PROFILES_CACHE_TTL } from '../config/constants';
import { type ChromeProfile, chromeProfilesSchema } from '../models/chrome-profile.model';
import type { ProfileIssue } from '../models/profile-issue.model';
import type { Settings } from '../models/settings.model';
import { getProfiles } from './local-state.service';
import { containsTerm, searchProfiles } from './profile-search.service';

interface LoadedProfiles {
  profiles: ChromeProfile[];
  issues: ProfileIssue[];
}

function hasProfiles(profiles: ChromeProfile[]): boolean {
  return profiles.length > 0;
}

/** Never throws, so an unreadable `Local State` shows up as a row explaining it rather than as an empty list. */
async function loadProfiles(cache: Cache, { force = false }: { force?: boolean } = {}): Promise<LoadedProfiles> {
  try {
    const profiles = await loadCached(
      cache,
      PROFILES_CACHE_KEY,
      PROFILES_CACHE_TTL,
      chromeProfilesSchema,
      getProfiles,
      hasProfiles,
      { force },
    );
    if (!hasProfiles(profiles)) {
      return { profiles, issues: [{ kind: 'no-profiles' }] };
    }

    return { profiles, issues: [] };
  } catch (error) {
    const message = toErrorMessage(error);

    return { profiles: [], issues: [{ kind: 'local-state-unreadable', message }] };
  }
}

/**
 * Fuzzy search matches almost any text, so the cache counts as stale when no cached profile contains the term:
 * the profile may have been added or renamed after the cache filled.
 */
async function loadForTerm(cache: Cache, term: string): Promise<LoadedProfiles> {
  const cached = await loadProfiles(cache);
  if (cached.issues.length > 0) {
    return cached;
  }

  const known = containsTerm(cached.profiles, term);
  if (known) {
    return cached;
  }

  const fresh = await loadProfiles(cache, { force: true });

  return fresh;
}

export async function findProfiles(cache: Cache, term: string, settings: Settings): Promise<LoadedProfiles> {
  const loaded = await loadForTerm(cache, term);
  const profiles = searchProfiles(loaded.profiles, term, settings);
  if (profiles.length > 0 || loaded.issues.length > 0) {
    return { profiles, issues: loaded.issues };
  }

  return { profiles: [], issues: [{ kind: 'no-match', term }] };
}
