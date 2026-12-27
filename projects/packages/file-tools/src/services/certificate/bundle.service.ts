import forge from 'node-forge';

const { asn1, pkcs12 } = forge;

/** The version and the content. The integrity check comes after them */
const BUNDLE_PARTS_WITHOUT_CHECK = 2;
/** What forge says about a file that no password opens */
const UNREADABLE_BUNDLE = /cannot read|supported/i;

export type Bundle = forge.pkcs12.Pkcs12Pfx;
type Decryption = { kind: 'decrypted'; bundle: Bundle } | { kind: 'failed'; message: string };
type BundleOpening = Decryption | { kind: 'wrong-password' };

export function parseBundle(file: Buffer): forge.asn1.Asn1 | null {
  try {
    return asn1.fromDer(file.toString('binary'));
  } catch {
    return null;
  }
}

function hasIntegrityCheck({ value }: forge.asn1.Asn1): boolean {
  return value.length > BUNDLE_PARTS_WITHOUT_CHECK;
}

function withoutIntegrityCheck(parsed: forge.asn1.Asn1): forge.asn1.Asn1 {
  if (!Array.isArray(parsed.value)) {
    return parsed;
  }

  const value = parsed.value.slice(0, BUNDLE_PARTS_WITHOUT_CHECK);
  return { ...parsed, value };
}

function decryptBundle(parsed: forge.asn1.Asn1, password: string): Decryption {
  try {
    const bundle = pkcs12.pkcs12FromAsn1(parsed, false, password);
    return { kind: 'decrypted', bundle };
  } catch (error) {
    return { kind: 'failed', message: error instanceof Error ? error.message : '' };
  }
}

/**
 * A bundle can check its password in one text encoding and encrypt with another, and forge uses one for both.
 * The second try therefore uses UTF-8 and leaves out the check, which also opens a bundle whose check forge cannot read.
 */
export function openBundle(parsed: forge.asn1.Asn1, password: string): BundleOpening {
  const first = decryptBundle(parsed, password);
  if (first.kind === 'decrypted') {
    return first;
  }

  if (first.message.includes('Invalid password')) {
    return { kind: 'wrong-password' };
  }

  const unchecked = withoutIntegrityCheck(parsed);
  const encodedPassword = forge.util.encodeUtf8(password);
  const second = decryptBundle(unchecked, encodedPassword);
  const passwordIsRight = hasIntegrityCheck(parsed) && !first.message.includes('unsupported MAC');
  if (second.kind === 'decrypted' || passwordIsRight || UNREADABLE_BUNDLE.test(second.message)) {
    return second;
  }

  return { kind: 'wrong-password' };
}
