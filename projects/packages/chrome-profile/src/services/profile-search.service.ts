import Fuse from 'fuse.js';
import { PROFILE_SEARCH_KEYS } from '../config/search.config';
import type { ChromeProfile } from '../models/chrome-profile.model';
import type { Settings } from '../models/settings.model';

export function searchProfiles(profiles: ChromeProfile[], term: string, settings: Settings): ChromeProfile[] {
  const { limit, threshold } = settings;
  const query = term.trim();
  if (query.length === 0) {
    return profiles.slice(0, limit);
  }

  const fuse = new Fuse(profiles, {
    keys: PROFILE_SEARCH_KEYS,
    isCaseSensitive: false,
    shouldSort: true,
    findAllMatches: true,
    ignoreLocation: true,
    threshold,
  });
  const results = fuse.search(query, { limit });

  return results.map(({ item }) => item);
}

function profileContains(profile: ChromeProfile, query: string): boolean {
  const values = PROFILE_SEARCH_KEYS.map(({ name }) => profile[name].toLowerCase());

  return values.some((value) => value.includes(query));
}

export function containsTerm(profiles: ChromeProfile[], term: string): boolean {
  const query = term.trim().toLowerCase();

  return profiles.some((profile) => profileContains(profile, query));
}
