import { describe, expect, it } from 'vitest';
import { toProfileItem } from './profile-item.service';
import { SIGNED_OUT, WORK } from './profiles.mock';

describe('profile-item.service', () => {
  describe('toProfileItem', () => {
    it('should show a signed-in profile with its email, folder and picture', () => {
      expect(toProfileItem(WORK)).toEqual({
        uid: 'Profile 4',
        title: 'Work',
        subtitle: 'dana@acme.io · Profile 4',
        arg: 'Profile 4',
        icon: { path: '/Chrome/Profile 4/Google Profile Picture.png' },
      });
    });

    it('should show only the folder for a signed-out profile, with the workflow icon', () => {
      expect(toProfileItem(SIGNED_OUT)).toEqual({
        uid: 'Profile 3',
        title: 'Freelance',
        subtitle: 'Profile 3',
        arg: 'Profile 3',
      });
    });
  });
});
