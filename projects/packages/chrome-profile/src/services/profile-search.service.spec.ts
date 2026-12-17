import { describe, expect, it } from 'vitest';
import { containsTerm, searchProfiles } from './profile-search.service';
import { PRIVATE, PROFILES, SIGNED_OUT, WORK } from './profiles.mock';

const SEARCH = { limit: 10, threshold: 0.4 };

describe('profile-search.service', () => {
  describe('searchProfiles', () => {
    it('should keep the most recent first order for an empty search', () => {
      expect(searchProfiles(PROFILES, '  ', SEARCH)).toEqual(PROFILES);
    });

    it('should show no more profiles than the limit', () => {
      expect(searchProfiles(PROFILES, '', { ...SEARCH, limit: 2 })).toEqual([WORK, PRIVATE]);
    });

    it.each([
      ['the profile name', 'work', WORK],
      ['a part of the email', 'gmail', PRIVATE],
      ['the organization', 'acme', WORK],
      ['the folder', 'profile 3', SIGNED_OUT],
      ['a typo', 'frelance', SIGNED_OUT],
    ])('should find a profile by %s', (_case, term, expected) => {
      const [first] = searchProfiles(PROFILES, term, SEARCH);

      expect(first).toEqual(expected);
    });

    it('should return nothing when no profile is close', () => {
      expect(searchProfiles(PROFILES, 'zzzz', SEARCH)).toEqual([]);
    });
  });

  describe('containsTerm', () => {
    it.each([
      ['an empty term', '  ', true],
      ['a part of a name, in any case', 'WOR', true],
      ['a part of an email', 'acme.io', true],
      ['a typo', 'frelance', false],
    ])('should answer for %s', (_case, term, expected) => {
      expect(containsTerm(PROFILES, term)).toBe(expected);
    });
  });
});
