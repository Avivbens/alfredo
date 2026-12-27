import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SIGNER_EMAIL, createSignatureFixtures } from '../testing/signature-fixtures';
import { toCertificateInfo } from './certificate-info.util';

describe('certificate-info.util', () => {
  let fixtures: ReturnType<typeof createSignatureFixtures>;

  beforeAll(() => {
    fixtures = createSignatureFixtures();
  });

  afterAll(() => {
    fixtures.remove();
  });

  describe('toCertificateInfo', () => {
    it('should show the person with the email address, since an address alone can hide a verified name', () => {
      const certificate = fixtures.issueCertificate('/CN=Dana Levi');

      const info = toCertificateInfo(certificate);

      expect(info).toMatchObject({ name: `Dana Levi <${SIGNER_EMAIL}>`, issuer: 'Test Authority' });
      expect(info.validTo > info.validFrom).toBe(true);
    });

    it('should show a comma as it is, since Node.js puts a backslash before it', () => {
      const certificate = fixtures.issueCertificate('/CN=Example, Inc.');

      const info = toCertificateInfo(certificate);

      expect(info.name).toBe(`Example, Inc. <${SIGNER_EMAIL}>`);
    });

    it('should show the address once when it is also the name', () => {
      const certificate = fixtures.issueCertificate(`/CN=${SIGNER_EMAIL}`);

      const info = toCertificateInfo(certificate);

      expect(info.name).toBe(SIGNER_EMAIL);
    });
  });
});
