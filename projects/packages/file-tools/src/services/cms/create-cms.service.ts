import { ObjectIdentifier, OctetString, Sequence } from 'asn1js';
import { createHash, webcrypto } from 'node:crypto';
import {
  Attribute,
  Certificate,
  ContentInfo,
  EncapsulatedContentInfo,
  IssuerAndSerialNumber,
  SignedAndUnsignedAttributes,
  SignedData,
  SignerInfo,
  id_ContentType_Data,
  id_ContentType_SignedData,
} from 'pkijs';
import { toArrayBuffer } from '../../common/array-buffer.util';
import { CURVES } from '../../config/constants';
import type { SigningIdentity } from '../../models/signature.model';
import { addTimestamp } from './timestamp-request.service';

const HASH = 'SHA-256';
const CONTENT_TYPE_ATTRIBUTE = '1.2.840.113549.1.9.3';
const MESSAGE_DIGEST_ATTRIBUTE = '1.2.840.113549.1.9.4';
const SIGNING_CERTIFICATE_V2_ATTRIBUTE = '1.2.840.113549.1.9.16.2.47';

interface CreatedCms {
  cms: Buffer;
  timestamped: boolean;
}

function toHash(data: Uint8Array): OctetString {
  const digest = createHash('sha256').update(data).digest();

  return new OctetString({ valueHex: toArrayBuffer(digest) });
}

function toCertificate(der: Buffer): Certificate {
  const bytes = toArrayBuffer(der);

  return Certificate.fromBER(bytes);
}

function toKeyAlgorithm({
  privateKey,
}: SigningIdentity): webcrypto.RsaHashedImportParams | webcrypto.EcKeyImportParams {
  if (privateKey.asymmetricKeyType === 'rsa') {
    return { name: 'RSASSA-PKCS1-v1_5', hash: HASH };
  }

  const curve = privateKey.asymmetricKeyDetails?.namedCurve ?? '';
  return { name: 'ECDSA', namedCurve: CURVES[curve] ?? curve };
}

/** PAdES needs the hash of the certificate inside the signed part, so nobody can swap the certificate later */
function toSigningCertificate(certificate: Buffer): Sequence {
  const entry = new Sequence({ value: [toHash(certificate)] });
  const entries = new Sequence({ value: [entry] });

  return new Sequence({ value: [entries] });
}

function compareEncoded(first: Attribute, second: Attribute): number {
  const firstBytes = first.toSchema().toBER();
  const secondBytes = second.toSchema().toBER();

  return Buffer.compare(Buffer.from(firstBytes), Buffer.from(secondBytes));
}

/** The signature covers these in DER, and DER sorts the items of a set */
function toSignedAttributes(data: Buffer, certificate: Buffer): Attribute[] {
  const contentType = new ObjectIdentifier({ value: id_ContentType_Data });
  const digest = toHash(data);
  const signingCertificate = toSigningCertificate(certificate);
  const attributes = [
    new Attribute({ type: CONTENT_TYPE_ATTRIBUTE, values: [contentType] }),
    new Attribute({ type: MESSAGE_DIGEST_ATTRIBUTE, values: [digest] }),
    new Attribute({ type: SIGNING_CERTIFICATE_V2_ATTRIBUTE, values: [signingCertificate] }),
  ];

  return attributes.sort(compareEncoded);
}

function toSignerInfo(data: Buffer, certificate: Buffer): SignerInfo {
  const { issuer, serialNumber } = toCertificate(certificate);
  const attributes = toSignedAttributes(data, certificate);

  return new SignerInfo({
    version: 1,
    sid: new IssuerAndSerialNumber({ issuer, serialNumber }),
    signedAttrs: new SignedAndUnsignedAttributes({ type: 0, attributes }),
  });
}

async function importKey(identity: SigningIdentity): Promise<webcrypto.CryptoKey> {
  const encodedKey = identity.privateKey.export({ format: 'der', type: 'pkcs8' });
  const algorithm = toKeyAlgorithm(identity);

  return webcrypto.subtle.importKey('pkcs8', encodedKey, algorithm, false, ['sign']);
}

function toEncodedCms(signedData: SignedData): Buffer {
  const content = new ContentInfo({ contentType: id_ContentType_SignedData, content: signedData.toSchema(true) });
  const encoded = content.toSchema().toBER();

  return Buffer.from(encoded);
}

export async function createCms(data: Buffer, identity: SigningIdentity): Promise<CreatedCms> {
  const [own] = identity.certificates;
  if (!own) {
    throw new Error('the certificate file holds no certificate');
  }

  const key = await importKey(identity);
  const signerInfo = toSignerInfo(data, own);
  const signedData = new SignedData({
    version: 1,
    encapContentInfo: new EncapsulatedContentInfo({ eContentType: id_ContentType_Data }),
    certificates: identity.certificates.map(toCertificate),
    signerInfos: [signerInfo],
  });
  await signedData.sign(key, 0, HASH, toArrayBuffer(data));
  const timestamped = await addTimestamp(signerInfo);
  const cms = toEncodedCms(signedData);

  return { cms, timestamped };
}
