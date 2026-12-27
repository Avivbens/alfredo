import { secondsToMilliseconds } from 'date-fns';
import { X509Certificate } from 'node:crypto';
import { CertID, Certificate, OCSPRequest, Request } from 'pkijs';
import { toArrayBuffer } from '../../common/array-buffer.util';
import type { Revocation } from '../../models/signature.model';
import { readOcspReply } from './ocsp-reply.service';

const REQUEST_TIMEOUT = secondsToMilliseconds(10);
const OCSP_ADDRESS = /^OCSP - URI:(http.+)$/m;
/** Only names the certificate in the question. Many issuers know no other hash here */
const ID_HASH = 'SHA-1';

function toPkiCertificate({ raw }: X509Certificate): Certificate {
  const bytes = toArrayBuffer(raw);

  return Certificate.fromBER(bytes);
}

function findIssuer(own: X509Certificate, certificates: X509Certificate[]): X509Certificate | undefined {
  return certificates.find((candidate) => own.checkIssued(candidate) && own.verify(candidate.publicKey));
}

async function toCertificateId(own: X509Certificate, issuer: X509Certificate): Promise<CertID> {
  const id = new CertID();
  const issuerCertificate = toPkiCertificate(issuer);
  await id.createForCertificate(toPkiCertificate(own), { hashAlgorithm: ID_HASH, issuerCertificate });

  return id;
}

function toRequestBody(id: CertID): ArrayBuffer {
  const request = new OCSPRequest();
  request.tbsRequest.requestList = [new Request({ reqCert: id })];

  return request.toSchema(true).toBER();
}

async function askIssuer(address: string, id: CertID): Promise<ArrayBuffer | null> {
  const body = toRequestBody(id);
  const response = await fetch(address, {
    method: 'POST',
    headers: { 'content-type': 'application/ocsp-request' },
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });
  if (!response.ok) {
    return null;
  }

  return response.arrayBuffer();
}

/**
 * Asks the issuer if it revoked the first certificate. The certificate names the address to call,
 * so call this only after macOS trusts the issuer. Otherwise a PDF could make this Mac call any address.
 */
export async function readRevocation(certificates: Buffer[], now = new Date()): Promise<Revocation> {
  try {
    const [own, ...others] = certificates.map((certificate) => new X509Certificate(certificate));
    const issuer = own && findIssuer(own, others);
    const [, address] = OCSP_ADDRESS.exec(own?.infoAccess ?? '') ?? [];
    /** An issuer may forget a certificate after it expires, and then its "not revoked" means nothing */
    if (!own || !issuer || !address || now > new Date(own.validTo)) {
      return { kind: 'no-answer' };
    }

    const id = await toCertificateId(own, issuer);
    const reply = await askIssuer(address, id);
    if (!reply) {
      return { kind: 'no-answer' };
    }

    return await readOcspReply(reply, id, issuer, now);
  } catch {
    return { kind: 'no-answer' };
  }
}
