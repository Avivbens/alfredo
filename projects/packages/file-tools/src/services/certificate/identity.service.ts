import forge from 'node-forge';
import { X509Certificate, createPrivateKey } from 'node:crypto';
import type { KeyObject, KeyType } from 'node:crypto';
import { toCertificateInfo } from '../../common/certificate-info.util';
import type { SigningIdentity } from '../../models/signature.model';
import type { Bundle } from './bundle.service';

const { asn1, pki } = forge;
const KEY_TYPES: KeyType[] = ['rsa', 'ec'];

function toDer(node: forge.asn1.Asn1): Buffer {
  const encoded = asn1.toDer(node);

  return Buffer.from(encoded.getBytes(), 'binary');
}

function getBags(bundle: Bundle, bagType: string | undefined): forge.pkcs12.Bag[] {
  if (!bagType) {
    return [];
  }

  return bundle.getBags({ bagType })[bagType] ?? [];
}

/** forge parses only RSA keys. For another type it leaves `key` empty and gives the decrypted bytes in `asn1` */
function toKeyNode({ key, asn1: raw }: forge.pkcs12.Bag): forge.asn1.Asn1 {
  if (!key) {
    return raw;
  }

  const rsaKey = pki.privateKeyToAsn1(key);
  return pki.wrapRsaPrivateKey(rsaKey);
}

function toPrivateKey(bag: forge.pkcs12.Bag): KeyObject {
  const node = toKeyNode(bag);

  return createPrivateKey({ key: toDer(node), format: 'der', type: 'pkcs8' });
}

function toCertificate({ cert, asn1: raw }: forge.pkcs12.Bag): Buffer {
  if (!cert) {
    return toDer(raw);
  }

  const node = pki.certificateToAsn1(cert);
  return toDer(node);
}

function isCertificateOf(certificate: Buffer, privateKey: KeyObject): boolean {
  return new X509Certificate(certificate).checkPrivateKey(privateKey);
}

/** Returns null when the bundle has no private key that can sign, or no certificate for it */
export function toIdentity(bundle: Bundle): SigningIdentity | null {
  const shroudedBags = getBags(bundle, pki.oids['pkcs8ShroudedKeyBag']);
  const plainBags = getBags(bundle, pki.oids['keyBag']);
  const [keyBag] = [...shroudedBags, ...plainBags];
  if (!keyBag) {
    return null;
  }

  const privateKey = toPrivateKey(keyBag);
  const certificates = getBags(bundle, pki.oids['certBag']).map(toCertificate);
  const own = certificates.find((certificate) => isCertificateOf(certificate, privateKey));
  const keyType = privateKey.asymmetricKeyType;
  if (!own || !keyType || !KEY_TYPES.includes(keyType)) {
    return null;
  }

  const info = toCertificateInfo(own);
  const issuers = certificates.filter((certificate) => certificate !== own);
  return { info, privateKey, certificates: [own, ...issuers] };
}
