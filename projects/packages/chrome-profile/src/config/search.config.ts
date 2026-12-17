import type { ChromeProfile } from '../models/chrome-profile.model';

type SearchField = keyof Pick<ChromeProfile, 'name' | 'accountName' | 'email' | 'organization' | 'directory'>;

export const PROFILE_SEARCH_KEYS: { name: SearchField; weight: number }[] = [
  { name: 'name', weight: 3 },
  { name: 'accountName', weight: 2 },
  { name: 'email', weight: 2 },
  { name: 'organization', weight: 1 },
  { name: 'directory', weight: 1 },
];
