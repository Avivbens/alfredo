import type { ChromeProfile } from '../models/chrome-profile.model';

export const WORK: ChromeProfile = {
  directory: 'Profile 4',
  name: 'Work',
  accountName: 'Dana Levi',
  email: 'dana@acme.io',
  organization: 'acme.io',
  lastActive: 1765990000.5,
  picturePath: '/Chrome/Profile 4/Google Profile Picture.png',
};

export const PRIVATE: ChromeProfile = {
  directory: 'Default',
  name: 'Private',
  accountName: 'Dana Levi',
  email: 'dana.levi@gmail.com',
  organization: '',
  lastActive: 1765900000.25,
  picturePath: '/Chrome/Default/Google Profile Picture.png',
};

export const SIGNED_OUT: ChromeProfile = {
  directory: 'Profile 3',
  name: 'Freelance',
  accountName: '',
  email: '',
  organization: '',
  lastActive: 1765000000,
  picturePath: null,
};

/** Most recently active first, as the reader returns them. */
export const PROFILES: ChromeProfile[] = [WORK, PRIVATE, SIGNED_OUT];
