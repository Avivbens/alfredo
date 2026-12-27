import { addDays, addYears } from 'date-fns';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CERTIFICATE_PASSWORD, OCSP_URL, createSignatureFixtures } from '../../testing/signature-fixtures';
import { openCertificate } from './certificate.service';
import { readRevocation } from './revocation.service';

const fetchMock = vi.fn();
const NO_ANSWER = { kind: 'no-answer' };

describe('revocation.service', () => {
  let fixtures: ReturnType<typeof createSignatureFixtures>;
  let certificates: Buffer[];

  function replyWith(options: Parameters<typeof fixtures.replyToOcsp>[1]): void {
    fetchMock.mockImplementation(async (_url: string, { body }: { body: ArrayBuffer }) => {
      const reply = fixtures.replyToOcsp(body, options);
      return new Response(reply);
    });
  }

  beforeAll(() => {
    fixtures = createSignatureFixtures();
    const outcome = openCertificate(fixtures.rsa, CERTIFICATE_PASSWORD);
    if (outcome.kind !== 'opened') {
      throw new Error(outcome.kind);
    }

    certificates = outcome.identity.certificates;
  });

  afterAll(() => {
    fixtures.remove();
  });

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('readRevocation', () => {
    it.each(['ca', 'responder'] as const)('should accept an answer that the %s signed', async (signer) => {
      replyWith({ signer });

      const revocation = await readRevocation(certificates);

      expect(revocation).toEqual({ kind: 'not-revoked' });
      expect(fetchMock).toHaveBeenCalledWith(OCSP_URL, expect.objectContaining({ redirect: 'error' }));
    });

    it('should give the date of a revoked certificate', async () => {
      replyWith({ signer: 'responder', revoked: true });

      const revocation = await readRevocation(certificates);

      expect(revocation).toEqual({ kind: 'revoked', at: new Date('2026-12-01T12:00:00Z') });
    });

    it.each([
      ['another customer of the issuer', 'rsa'],
      ['a responder that the issuer did not appoint', 'stranger'],
    ] as const)('should refuse an answer from %s', async (_case, signer) => {
      replyWith({ signer });

      const revocation = await readRevocation(certificates);

      expect(revocation).toEqual(NO_ANSWER);
    });

    it('should refuse an answer about another certificate', async () => {
      const outcome = openCertificate(fixtures.ec, CERTIFICATE_PASSWORD);
      const others = outcome.kind === 'opened' ? outcome.identity.certificates : [];
      let otherReply = new Uint8Array();
      fetchMock.mockImplementation(async (_url: string, { body }: { body: ArrayBuffer }) => {
        otherReply = fixtures.replyToOcsp(body, { signer: 'ca', about: 'ec' });
        return new Response(otherReply);
      });
      const other = await readRevocation(others);
      fetchMock.mockImplementation(async () => new Response(otherReply));

      const revocation = await readRevocation(certificates);

      expect(other).toEqual({ kind: 'not-revoked' });
      expect(revocation).toEqual(NO_ANSWER);
    });

    it('should refuse a changed answer', async () => {
      fetchMock.mockImplementation(async (_url: string, { body }: { body: ArrayBuffer }) => {
        const reply = fixtures.replyToOcsp(body, { signer: 'ca', revoked: true });
        const changed = Buffer.from(reply).toString('latin1').replace('20261201120000Z', '20261202120000Z');
        return new Response(Buffer.from(changed, 'latin1'));
      });

      const revocation = await readRevocation(certificates);

      expect(revocation).toEqual(NO_ANSWER);
    });

    it.each([
      ['too old', 5],
      ['from the future', -5],
    ])('should refuse an answer that is %s, since somebody could replay it', async (_case, days) => {
      const now = addDays(new Date(), days);
      replyWith({ signer: 'ca' });

      const revocation = await readRevocation(certificates, now);

      expect(fetchMock).toHaveBeenCalledOnce();
      expect(revocation).toEqual(NO_ANSWER);
    });

    it('should not ask about an expired certificate, since an issuer may forget it', async () => {
      const now = addYears(new Date(), 2);

      const revocation = await readRevocation(certificates, now);

      expect(revocation).toEqual(NO_ANSWER);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('should not ask when the PDF does not hold the certificate of the issuer', async () => {
      const revocation = await readRevocation(certificates.slice(0, 1));

      expect(revocation).toEqual(NO_ANSWER);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
      ['does not answer', () => Promise.reject(new Error('offline'))],
      ['answers with an error', () => Promise.resolve(new Response('busy', { status: 503 }))],
      ['answers with something else', () => Promise.resolve(new Response('<html>'))],
      ['refuses the request', () => Promise.resolve(new Response(Buffer.from('30030a0106', 'hex')))],
    ])('should give no answer when the issuer %s', async (_case, reply) => {
      fetchMock.mockImplementation(reply);

      const revocation = await readRevocation(certificates);

      expect(revocation).toEqual(NO_ANSWER);
    });
  });
});
