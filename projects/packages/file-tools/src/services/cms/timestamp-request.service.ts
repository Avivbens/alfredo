import { Integer, OctetString } from 'asn1js';
import { secondsToMilliseconds } from 'date-fns';
import { createHash, randomBytes } from 'node:crypto';
import {
  AlgorithmIdentifier,
  Attribute,
  MessageImprint,
  SignedAndUnsignedAttributes,
  TimeStampReq,
  TimeStampResp,
  id_sha256,
} from 'pkijs';
import type { ContentInfo, SignerInfo } from 'pkijs';
import { toArrayBuffer } from '../../common/array-buffer.util';
import { TIMESTAMP_ATTRIBUTE, TIMESTAMP_URL } from '../../config/constants';
import { isTrustedByMacos } from '../certificate/trust.service';
import { readTimestamp } from './timestamp.service';

const REQUEST_TIMEOUT = secondsToMilliseconds(10);
const NONCE_BYTES = 8;
/** Keeps the random number after it positive */
const NONCE_START = Buffer.from([1]);

function toRequestBody(signature: Uint8Array): ArrayBuffer {
  const hash = createHash('sha256').update(signature).digest();
  const nonce = Buffer.concat([NONCE_START, randomBytes(NONCE_BYTES)]);
  const request = new TimeStampReq({
    version: 1,
    messageImprint: new MessageImprint({
      hashAlgorithm: new AlgorithmIdentifier({ algorithmId: id_sha256 }),
      hashedMessage: new OctetString({ valueHex: toArrayBuffer(hash) }),
    }),
    certReq: true,
    nonce: new Integer({ valueHex: toArrayBuffer(nonce) }),
  });

  return request.toSchema().toBER();
}

async function fetchToken(signature: Uint8Array): Promise<ContentInfo | null> {
  const body = toRequestBody(signature);
  const response = await fetch(TIMESTAMP_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/timestamp-query' },
    body,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });
  if (!response.ok) {
    return null;
  }

  const reply = await response.arrayBuffer();
  const { timeStampToken } = TimeStampResp.fromBER(reply);
  return timeStampToken ?? null;
}

/** The server gets only a hash. Resolves to null when it gives no valid timestamp that macOS trusts, because a signature is useful without one */
async function requestTimestamp(signature: Uint8Array): Promise<ContentInfo | null> {
  try {
    const token = await fetchToken(signature);
    if (!token) {
      return null;
    }

    const timestamp = await readTimestamp(token, signature);
    if (!timestamp) {
      return null;
    }

    const trusted = await isTrustedByMacos(timestamp.certificates, 'timestamping', timestamp.at);
    return trusted ? token : null;
  } catch {
    return null;
  }
}

/** Resolves to false when the signature stays without a timestamp */
export async function addTimestamp(signerInfo: SignerInfo): Promise<boolean> {
  const token = await requestTimestamp(signerInfo.signature.valueBlock.valueHexView);
  if (!token) {
    return false;
  }

  const attribute = new Attribute({ type: TIMESTAMP_ATTRIBUTE, values: [token.toSchema()] });
  signerInfo.unsignedAttrs = new SignedAndUnsignedAttributes({ type: 1, attributes: [attribute] });
  return true;
}
