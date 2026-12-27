import { fromBER } from 'asn1js';
import { ContentInfo, SignedData, id_ContentType_Data } from 'pkijs';
import { toArrayBuffer } from '../../common/array-buffer.util';
import type { TrustedTimestamp } from '../../models/signature.model';
import { verifySignedData } from './signed-data.service';
import type { SignedDataCheck } from './signed-data.service';
import { readOwnTimestamp } from './timestamp.service';
import { findUnsupportedKey, findUnsupportedPart } from './unsupported-cms.service';

/** The length byte of an encoding that gives no length in advance */
const STREAMED_LENGTH = 0x80;

export type CmsReading =
  | { kind: 'valid'; certificates: Buffer[]; timestamp: TrustedTimestamp | null }
  | { kind: 'invalid' }
  | { kind: 'unsupported'; type: string };

/** The PDF pads the space it reserved with zeros, so the real length comes from the encoding */
function parseSignedData(padded: Uint8Array): SignedData {
  const bytes = toArrayBuffer(padded);
  const { offset } = fromBER(bytes);
  const encoded = bytes.slice(0, offset);
  const { content } = ContentInfo.fromBER(encoded);

  return new SignedData({ schema: content });
}

/** A failed check says "changed" only when this Mac can do the check at all */
function toFailedReading(check: Exclude<SignedDataCheck, { kind: 'valid' }>): CmsReading {
  if (check.kind === 'no-signer') {
    return { kind: 'unsupported', type: 'no signer certificate' };
  }

  const type = findUnsupportedKey(check.signer);
  return type ? { kind: 'unsupported', type } : { kind: 'invalid' };
}

export async function readCms(padded: Uint8Array, data: Buffer): Promise<CmsReading> {
  if (padded[1] === STREAMED_LENGTH) {
    return { kind: 'unsupported', type: 'streamed encoding' };
  }

  try {
    const signedData = parseSignedData(padded);
    const { eContentType, eContent } = signedData.encapContentInfo;
    /** PKI.js checks embedded content in place of the PDF, so a forged file could carry a signature of something else */
    if (eContent || eContentType !== id_ContentType_Data) {
      return { kind: 'invalid' };
    }

    const type = findUnsupportedPart(signedData);
    if (type) {
      return { kind: 'unsupported', type };
    }

    const check = await verifySignedData(signedData, data);
    if (check.kind !== 'valid') {
      return toFailedReading(check);
    }

    const timestamp = await readOwnTimestamp(signedData);
    return { kind: 'valid', certificates: check.certificates, timestamp };
  } catch {
    return { kind: 'invalid' };
  }
}
