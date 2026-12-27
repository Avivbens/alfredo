import type { SignedData } from 'pkijs';
import { Certificate, SignedDataVerifyError } from 'pkijs';
import { toArrayBuffer } from '../../common/array-buffer.util';

/** `certificates` start with the one of the signer */
export type SignedDataCheck =
  { kind: 'valid'; certificates: Buffer[] } | { kind: 'invalid'; signer: Buffer } | { kind: 'no-signer' };

function toDer(certificate: Certificate): Buffer {
  return Buffer.from(certificate.toSchema().toBER());
}

function toFailure(signer: Certificate | null | undefined): SignedDataCheck {
  if (!signer) {
    return { kind: 'no-signer' };
  }

  const der = toDer(signer);
  return { kind: 'invalid', signer: der };
}

/** Checks the only signer of the data */
export async function verifySignedData(signedData: SignedData, data: Uint8Array): Promise<SignedDataCheck> {
  try {
    const result = await signedData.verify({ signer: 0, data: toArrayBuffer(data), extendedMode: true });
    const { signatureVerified, signerCertificate } = result;
    if (!signatureVerified || !signerCertificate) {
      return toFailure(signerCertificate);
    }

    const own = toDer(signerCertificate);
    const embedded = (signedData.certificates ?? []).filter((entry) => entry instanceof Certificate).map(toDer);
    const issuers = embedded.filter((certificate) => !certificate.equals(own));

    return { kind: 'valid', certificates: [own, ...issuers] };
  } catch (error) {
    const signer = error instanceof SignedDataVerifyError ? error.signerCertificate : null;
    return toFailure(signer);
  }
}
