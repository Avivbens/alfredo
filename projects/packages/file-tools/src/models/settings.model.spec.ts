import { homedir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { settingsSchema } from './settings.model';

describe('settings.model', () => {
  describe('settingsSchema', () => {
    it('should expand the home folder of the certificate path, since only a shell does that by itself', () => {
      const settings = settingsSchema.parse({ signing_certificate: '~/Documents/dana.pfx' });

      expect(settings.signing_certificate).toBe(`${homedir()}/Documents/dana.pfx`);
    });

    it.each([
      ['1', true],
      ['0', false],
    ])('should read the checkbox value %s of the revocation check as %s', (value, expected) => {
      const settings = settingsSchema.parse({ check_revocation: value });

      expect(settings.check_revocation).toBe(expected);
    });

    it('should work without a certificate, since only Sign PDF needs one', () => {
      const settings = settingsSchema.parse({});

      expect(settings).toEqual({ hide_file_names: false, signing_certificate: '', check_revocation: true });
    });
  });
});
