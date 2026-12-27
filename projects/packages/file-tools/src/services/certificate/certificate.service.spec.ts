import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CERTIFICATE_PASSWORD, SIGNER_EMAIL, createSignatureFixtures } from '../../testing/signature-fixtures';
import { openCertificate } from './certificate.service';

describe('certificate.service', () => {
  let fixtures: ReturnType<typeof createSignatureFixtures>;

  beforeAll(() => {
    fixtures = createSignatureFixtures();
  });

  afterAll(() => {
    fixtures.remove();
  });

  describe('openCertificate', () => {
    it.each(['rsa', 'ec'] as const)('should open a certificate with an %s key and put the signer first', (type) => {
      const outcome = openCertificate(fixtures[type], CERTIFICATE_PASSWORD);

      expect(outcome).toMatchObject({
        kind: 'opened',
        identity: { info: { name: SIGNER_EMAIL, issuer: 'Test Authority' } },
      });
      expect(outcome.kind === 'opened' && outcome.identity.certificates).toHaveLength(2);
    });

    it('should tell a wrong password from a file that is not a certificate', () => {
      const wrong = openCertificate(fixtures.rsa, 'not-it');
      const unreadable = openCertificate(Buffer.from('plain text'), CERTIFICATE_PASSWORD);

      expect(wrong).toEqual({ kind: 'wrong-password' });
      expect(unreadable).toEqual({ kind: 'unreadable' });
    });

    it.each([
      ['letters outside ASCII', 'pässwörd', []],
      ['no integrity check', CERTIFICATE_PASSWORD, ['-nomac']],
      ['a newer integrity check', CERTIFICATE_PASSWORD, ['-pbmac1_pbkdf2']],
    ])('should open a file with %s, and ask again only for a wrong password', (_case, password, options) => {
      const file = fixtures.exportBundle(password, ...options);
      if (!file) {
        return;
      }

      const right = openCertificate(file, password);
      const wrong = openCertificate(file, 'not-ït');

      expect(right.kind).toBe('opened');
      expect(wrong).toEqual({ kind: 'wrong-password' });
    });

    it('should not ask for a password again when the file is no certificate bundle', () => {
      const certificate = fixtures.issueCertificate('/CN=Dana Levi');

      const outcome = openCertificate(certificate, CERTIFICATE_PASSWORD);

      expect(outcome).toEqual({ kind: 'unreadable' });
    });

    it('should refuse a certificate outside its dates', () => {
      const late = openCertificate(fixtures.rsa, CERTIFICATE_PASSWORD, new Date('2100-01-01'));
      const early = openCertificate(fixtures.rsa, CERTIFICATE_PASSWORD, new Date('2000-01-01'));

      expect(late.kind).toBe('expired');
      expect(early.kind).toBe('not-yet-valid');
    });
  });
});
