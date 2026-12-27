import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument, PDFName } from '@cantoo/pdf-lib';
import type { SigningIdentity } from '../../models/signature.model';
import {
  CERTIFICATE_PASSWORD,
  SIGNER_EMAIL,
  createPdf,
  createSignatureFixtures,
} from '../../testing/signature-fixtures';
import { openCertificate } from '../certificate/certificate.service';
import { readSignatures } from '../signature-check/signature-check.service';
import { signPdf } from './pdf-signature.service';

const { isTrustedByMacos } = vi.hoisted(() => ({ isTrustedByMacos: vi.fn() }));
vi.mock('../certificate/trust.service', () => ({ isTrustedByMacos }));

const fetchMock = vi.fn();

function readLastTableType(bytes: Buffer): string {
  const text = bytes.toString('latin1');
  const [, offset = ''] = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(text) ?? [];

  return text.startsWith('xref', Number(offset)) ? 'classic' : 'compressed';
}

describe('pdf-signature.service', () => {
  let fixtures: ReturnType<typeof createSignatureFixtures>;

  function open(type: 'rsa' | 'ec'): SigningIdentity {
    const outcome = openCertificate(fixtures[type], CERTIFICATE_PASSWORD);
    if (outcome.kind !== 'opened') {
      throw new Error(outcome.kind);
    }

    return outcome.identity;
  }

  beforeAll(() => {
    fixtures = createSignatureFixtures();
  });

  afterAll(() => {
    fixtures.remove();
  });

  beforeEach(() => {
    isTrustedByMacos.mockReset();
    isTrustedByMacos.mockResolvedValue(true);
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (_url: string, { body }: { body: ArrayBuffer }) => {
      const reply = fixtures.replyToTimestamp(body);
      return new Response(reply);
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('signPdf', () => {
    it.each(['rsa', 'ec'] as const)('should sign with an %s key and keep the source bytes', async (type) => {
      const source = await createPdf();

      const signed = await signPdf(source, open(type));

      const signatures = await readSignatures(signed.bytes);
      expect(signed.timestamped).toBe(true);
      expect(signed.bytes.subarray(0, source.length).equals(source)).toBe(true);
      expect(signatures).toMatchObject([{ kind: 'checked', content: 'unchanged' }]);
      expect(signatures[0]).toHaveProperty('timestamp.at');
    });

    /** With a classic table after a compressed one, Preview lost the pages and showed a blank document */
    it.each([
      ['classic', false],
      ['compressed', true],
    ])('should keep the %s object table of the source, also for a second signature', async (type, useObjectStreams) => {
      const source = await createPdf(useObjectStreams);

      const once = await signPdf(source, open('rsa'));
      const twice = await signPdf(once.bytes, open('ec'));

      expect(readLastTableType(source)).toBe(type);
      expect(readLastTableType(once.bytes)).toBe(type);
      expect(readLastTableType(twice.bytes)).toBe(type);
    });

    it('should not sign a PDF whose object table is not where it says, since the copy could open blank', async () => {
      const source = await createPdf();
      const damaged = source.toString('latin1').replace(/startxref\n\d+/, 'startxref\n12');

      await expect(signPdf(Buffer.from(damaged, 'latin1'), open('rsa'))).rejects.toThrow('object table');
    });

    it('should drop a timestamp from a server that macOS does not trust', async () => {
      isTrustedByMacos.mockResolvedValue(false);
      const source = await createPdf();

      const signed = await signPdf(source, open('rsa'));

      const signatures = await readSignatures(signed.bytes);
      expect(signed.timestamped).toBe(false);
      expect(signatures).toMatchObject([{ kind: 'checked', timestamp: null }]);
      expect(isTrustedByMacos).toHaveBeenCalledWith(expect.any(Array), 'timestamping', expect.any(Date));
    });

    it('should sign a PDF that has a sound object table in compressed form', async () => {
      const source = await createPdf(true);

      const signed = await signPdf(source, open('rsa'));

      const signatures = await readSignatures(signed.bytes);
      expect(signatures).toMatchObject([{ kind: 'checked', content: 'unchanged' }]);
    });

    it('should send only a hash to the timestamp server', async () => {
      const source = await createPdf();

      await signPdf(source, open('rsa'));

      const body: ArrayBuffer = fetchMock.mock.calls[0]?.[1].body;
      expect(body.byteLength).toBeLessThan(100);
    });

    it.each([
      ['does not answer', () => Promise.reject(new Error('offline'))],
      ['answers with an error', () => Promise.resolve(new Response('busy', { status: 503 }))],
      ['answers with something else', () => Promise.resolve(new Response('<html>'))],
    ])('should still sign when the timestamp server %s', async (_case, reply) => {
      fetchMock.mockImplementation(reply);
      const source = await createPdf();

      const signed = await signPdf(source, open('rsa'));

      const signatures = await readSignatures(signed.bytes);
      expect(signed.timestamped).toBe(false);
      expect(signatures).toMatchObject([{ kind: 'checked', content: 'unchanged', timestamp: null }]);
      expect(signatures[0]).toHaveProperty('claimedAt', expect.any(Date));
    });

    it('should refuse a timestamp that belongs to another signature', async () => {
      const source = await createPdf();
      let first: Uint8Array<ArrayBuffer> | null = null;
      fetchMock.mockImplementation(async (_url: string, { body }: { body: ArrayBuffer }) => {
        first ??= fixtures.replyToTimestamp(body);
        return new Response(first);
      });
      await signPdf(source, open('rsa'));

      const second = await signPdf(source, open('ec'));

      expect(second.timestamped).toBe(false);
    });

    it('should keep the first signature when a second person signs', async () => {
      const source = await createPdf();
      const once = await signPdf(source, open('rsa'));

      const twice = await signPdf(once.bytes, open('ec'));

      const signatures = await readSignatures(twice.bytes);
      expect(signatures).toMatchObject([
        { kind: 'checked', content: 'added-to' },
        { kind: 'checked', content: 'unchanged' },
      ]);
    });

    it('should leave the page content alone, because a strict checker rejects the earlier signature otherwise', async () => {
      const source = await createPdf();
      const before = await PDFDocument.load(source);
      const contents = String(before.getPage(0).node.get(PDFName.of('Contents')));

      const signed = await signPdf(source, open('rsa'));

      const after = await PDFDocument.load(signed.bytes);
      expect(String(after.getPage(0).node.get(PDFName.of('Contents')))).toBe(contents);
    });

    it('should name the signer in the certificate it embeds', async () => {
      const source = await createPdf();

      const signed = await signPdf(source, open('rsa'));

      const [signature] = await readSignatures(signed.bytes);
      expect(signature).toMatchObject({ signer: { name: SIGNER_EMAIL, issuer: 'Test Authority' } });
    });

    it('should refuse a PDF whose author allows no changes', async () => {
      const document = await PDFDocument.create();
      document.addPage();
      const { context } = document;
      const params = context.obj({ Type: 'TransformParams', P: 1 });
      const reference = context.obj({ Type: 'SigRef', TransformMethod: 'DocMDP', TransformParams: params });
      const certification = context.register(context.obj({ Type: 'Sig', Reference: [reference] }));
      document.catalog.set(PDFName.of('Perms'), context.obj({ DocMDP: certification }));
      const bytes = await document.save();

      await expect(signPdf(Buffer.from(bytes), open('rsa'))).rejects.toThrow('allows no changes');
    });
  });
});
