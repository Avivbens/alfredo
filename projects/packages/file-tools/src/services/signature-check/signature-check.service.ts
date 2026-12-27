import { PDFDocument, PDFHexString, PDFName, PDFString } from '@cantoo/pdf-lib';
import type { PDFDict } from '@cantoo/pdf-lib';
import { toCertificateInfo } from '../../common/certificate-info.util';
import type { PdfSignature } from '../../models/signature.model';
import { readCms } from '../cms/read-cms.service';
import { findSignatureValues } from './signature-fields.service';
import { readSignedRange } from './signed-range.service';

const DETACHED_TYPES = ['adbe.pkcs7.detached', 'ETSI.CAdES.detached'];
const CHANGED: PdfSignature = { kind: 'changed' };

function readClaimedTime(value: PDFDict): Date | null {
  try {
    const time = value.lookup(PDFName.of('M'));
    if (time instanceof PDFString || time instanceof PDFHexString) {
      return time.decodeDate();
    }

    return null;
  } catch {
    return null;
  }
}

async function readSignature(bytes: Buffer, value: PDFDict): Promise<PdfSignature> {
  const type = value.lookupMaybe(PDFName.of('SubFilter'), PDFName)?.decodeText() ?? 'unknown type';
  if (!DETACHED_TYPES.includes(type)) {
    return { kind: 'unsupported', type };
  }

  const contents = value.lookup(PDFName.of('Contents'));
  if (!(contents instanceof PDFHexString)) {
    return CHANGED;
  }

  const encoded = contents.asBytes();
  const range = readSignedRange(bytes, value, encoded);
  if (!range) {
    return CHANGED;
  }

  const reading = await readCms(encoded, range.data);
  if (reading.kind === 'unsupported') {
    return reading;
  }

  const [own] = reading.kind === 'valid' ? reading.certificates : [];
  if (reading.kind === 'invalid' || !own) {
    return CHANGED;
  }

  return {
    kind: 'checked',
    content: range.end === bytes.length ? 'unchanged' : 'added-to',
    signer: toCertificateInfo(own),
    certificates: reading.certificates,
    timestamp: reading.timestamp,
    claimedAt: readClaimedTime(value),
  };
}

/** In the order of the fields. Says nothing about trust in the issuer */
export async function readSignatures(bytes: Buffer): Promise<PdfSignature[]> {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const values = findSignatureValues(document);

  return Promise.all(values.map((value) => readSignature(bytes, value)));
}
