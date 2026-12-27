import { OctetString, fromBER } from 'asn1js';
import { ContentInfo, SignedData, id_ContentType_SignedData } from 'pkijs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PDFDocument, PDFHexString, PDFName } from '@cantoo/pdf-lib';
import { CERTIFICATE_PASSWORD, createPdf, createSignatureFixtures } from '../../testing/signature-fixtures';
import { openCertificate } from '../certificate/certificate.service';
import { signPdf } from '../sign/pdf-signature.service';
import { readSignatures } from './signature-check.service';

function replaceOnce(bytes: Buffer, from: string, to: string): Buffer {
  const text = bytes.toString('latin1');
  expect(text).toContain(from);

  return Buffer.from(text.replace(from, to), 'latin1');
}

async function createSignatureOfType(subFilter: string, contents: string): Promise<Buffer> {
  const document = await PDFDocument.create();
  document.addPage();
  const { context } = document;
  const value = context.obj({
    Type: 'Sig',
    SubFilter: subFilter,
    ByteRange: [0, 10, 20, 10],
    Contents: PDFHexString.of(contents),
  });
  const field = context.register(context.obj({ FT: 'Sig', V: context.register(value) }));
  document.catalog.set(PDFName.of('AcroForm'), context.obj({ Fields: [field] }));
  const bytes = await document.save();

  return Buffer.from(bytes);
}

async function signedOverOwnContent(signedData: SignedData, content: Buffer): Promise<Buffer> {
  const valueHex = new Uint8Array(content).buffer;
  signedData.encapContentInfo.eContent = new OctetString({ valueHex });
  const valid = await signedData.verify({ signer: 0 });
  expect(valid).toBe(true);

  const wrapped = new ContentInfo({ contentType: id_ContentType_SignedData, content: signedData.toSchema(true) });
  return Buffer.from(wrapped.toSchema().toBER());
}

describe('signature-check.service', () => {
  let signed: Buffer;

  beforeAll(async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const fixtures = createSignatureFixtures();
    const outcome = openCertificate(fixtures.rsa, CERTIFICATE_PASSWORD);
    fixtures.remove();
    if (outcome.kind !== 'opened') {
      throw new Error(outcome.kind);
    }

    const source = await createPdf();
    const result = await signPdf(source, outcome.identity);
    signed = result.bytes;
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  describe('readSignatures', () => {
    it('should find no signature in a plain PDF', async () => {
      const source = await createPdf();

      const signatures = await readSignatures(source);

      expect(signatures).toEqual([]);
    });

    it('should report one changed byte', async () => {
      const changed = replaceOnce(signed, '/MediaBox [ 0 0 300 200 ]', '/MediaBox [ 0 0 300 100 ]');

      const signatures = await readSignatures(changed);

      expect(signatures).toEqual([{ kind: 'changed' }]);
    });

    it('should report content after the signature as added', async () => {
      const longer = Buffer.concat([signed, Buffer.from('% a later note\n')]);

      const signatures = await readSignatures(longer);

      expect(signatures).toMatchObject([{ kind: 'checked', content: 'added-to' }]);
    });

    it('should not trust a byte range that skips more than the signature', async () => {
      const [range = ''] = /\/ByteRange \[ 0 \d+ \d+ \d+/.exec(signed.toString('latin1')) ?? [];
      const [, , , , gapEnd = '', length = ''] = range.split(' ');
      const forged = range.replace(`${gapEnd} ${length}`, `${Number(gapEnd) + 9} ${Number(length) - 9}`);
      const bytes = replaceOnce(signed, range, forged.padEnd(range.length));

      const signatures = await readSignatures(bytes);

      expect(signatures).toEqual([{ kind: 'changed' }]);
    });

    it('should never call an unknown signature type valid', async () => {
      const bytes = await createSignatureOfType('adbe.x509.rsa_sha1', '00');

      const signatures = await readSignatures(bytes);

      expect(signatures).toEqual([{ kind: 'unsupported', type: 'adbe.x509.rsa_sha1' }]);
    });

    /** PKI.js checks embedded content in place of the PDF, so a real signature of other content passed for any PDF */
    it('should refuse a signature that carries its own content', async () => {
      const text = signed.toString('latin1');
      const [, hex = ''] = /\/Contents <([\da-f]+)>/.exec(text) ?? [];
      const encoded = new Uint8Array(Buffer.from(hex, 'hex')).buffer;
      const { offset } = fromBER(encoded);
      const signedData = new SignedData({ schema: ContentInfo.fromBER(encoded.slice(0, offset)).content });
      const [, first = 0, second = 0] = /\/ByteRange \[ 0 (\d+) (\d+)/.exec(text)?.map(Number) ?? [];
      const original = Buffer.concat([signed.subarray(0, first), signed.subarray(second)]);
      const small = await signedOverOwnContent(signedData, original);
      const forged = text
        .replace(hex, small.toString('hex').padEnd(hex.length, '0'))
        .replace('/MediaBox [ 0 0 300 200 ]', '/MediaBox [ 0 0 300 100 ]');

      const signatures = await readSignatures(Buffer.from(forged, 'latin1'));

      expect(signatures).toEqual([{ kind: 'changed' }]);
    });

    it('should report a damaged signature as changed', async () => {
      const bytes = await createSignatureOfType('ETSI.CAdES.detached', 'abcdef');

      const signatures = await readSignatures(bytes);

      expect(signatures).toEqual([{ kind: 'changed' }]);
    });
  });
});
