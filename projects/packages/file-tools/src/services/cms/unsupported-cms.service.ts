import { X509Certificate } from 'node:crypto';
import { id_sha1, id_sha256, id_sha384, id_sha512 } from 'pkijs';
import type { SignedData } from 'pkijs';
import { CURVES } from '../../config/constants';

const SUPPORTED_HASHES = [id_sha256, id_sha384, id_sha512];
const OTHER_HASH_NAMES: Record<string, string> = {
  '1.2.840.113549.2.5': 'MD5',
  [id_sha1]: 'SHA-1',
  '2.16.840.1.101.3.4.2.4': 'SHA-224',
};

export function findUnsupportedPart({ signerInfos }: SignedData): string | null {
  const [signerInfo] = signerInfos;
  if (!signerInfo || signerInfos.length > 1) {
    return `${signerInfos.length} signers in one signature`;
  }

  const { algorithmId } = signerInfo.digestAlgorithm;
  if (!SUPPORTED_HASHES.includes(algorithmId)) {
    return OTHER_HASH_NAMES[algorithmId] ?? `hash ${algorithmId}`;
  }

  return null;
}

export function findUnsupportedKey(certificate: Buffer): string | null {
  try {
    const { publicKey } = new X509Certificate(certificate);
    const { asymmetricKeyType: type = 'unknown', asymmetricKeyDetails } = publicKey;
    const curve = asymmetricKeyDetails?.namedCurve ?? '';
    if (type === 'rsa' || (type === 'ec' && CURVES[curve])) {
      return null;
    }

    return `key ${type} ${curve}`.trimEnd();
  } catch {
    return 'unknown key';
  }
}
