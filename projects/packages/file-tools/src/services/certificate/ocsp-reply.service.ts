import { GeneralizedTime } from 'asn1js';
import { addDays, addMinutes } from 'date-fns';
import { X509Certificate } from 'node:crypto';
import { BasicOCSPResponse, Certificate, OCSPResponse, getCrypto } from 'pkijs';
import type { CertID, SingleResponse } from 'pkijs';
import { toArrayBuffer } from '../../common/array-buffer.util';
import type { Revocation } from '../../models/signature.model';

const OCSP_SIGNING = '1.3.6.1.5.5.7.3.9';
const CLOCK_DIFFERENCE_MINUTES = 5;
const GOOD_TAG = 0;
const REVOKED_TAG = 1;

const NO_ANSWER: Revocation = { kind: 'no-answer' };

function isAppointedBy(issuer: X509Certificate, responder: X509Certificate, now: Date): boolean {
  const isCurrent = now >= new Date(responder.validFrom) && now <= new Date(responder.validTo);
  const mayAnswer = responder.keyUsage?.includes(OCSP_SIGNING) ?? false;

  return isCurrent && mayAnswer && responder.verify(issuer.publicKey);
}

/** Every customer of the issuer has a certificate from it, so only one made for revocation answers may sign this */
function findSigners(reply: BasicOCSPResponse, issuer: X509Certificate, now: Date): X509Certificate[] {
  const embedded = (reply.certs ?? []).map((entry) => {
    const encoded = entry.toSchema().toBER();
    return new X509Certificate(Buffer.from(encoded));
  });
  const responders = embedded.filter((certificate) => isAppointedBy(issuer, certificate, now));

  return [issuer, ...responders];
}

async function isSignedBy(reply: BasicOCSPResponse, signer: X509Certificate): Promise<boolean> {
  const { subjectPublicKeyInfo } = Certificate.fromBER(toArrayBuffer(signer.raw));
  const { tbsResponseData, signature, signatureAlgorithm } = reply;

  try {
    const data = toArrayBuffer(tbsResponseData.tbsView);
    return await getCrypto(true).verifyWithPublicKey(data, signature, subjectPublicKeyInfo, signatureAlgorithm);
  } catch {
    return false;
  }
}

/** Without the dates, somebody could send an old answer from before the certificate was revoked */
function isCurrent({ thisUpdate, nextUpdate }: SingleResponse, now: Date): boolean {
  const latestStart = addMinutes(now, CLOCK_DIFFERENCE_MINUTES);
  const end = nextUpdate ?? addDays(thisUpdate, 1);
  const latestEnd = addMinutes(end, CLOCK_DIFFERENCE_MINUTES);

  return thisUpdate <= latestStart && now <= latestEnd;
}

function toRevocation({ certStatus }: SingleResponse): Revocation {
  const { tagNumber } = certStatus.idBlock;
  if (tagNumber === GOOD_TAG) {
    return { kind: 'not-revoked' };
  }

  const [time] = tagNumber === REVOKED_TAG ? certStatus.valueBlock.value : [];
  if (time instanceof GeneralizedTime) {
    return { kind: 'revoked', at: time.toDate() };
  }

  return NO_ANSWER;
}

/** Throws when the reply is not an OCSP reply */
export async function readOcspReply(
  encoded: ArrayBuffer,
  wanted: CertID,
  issuer: X509Certificate,
  now: Date,
): Promise<Revocation> {
  const { responseBytes } = OCSPResponse.fromBER(encoded);
  if (!responseBytes) {
    return NO_ANSWER;
  }

  const content = toArrayBuffer(responseBytes.response.valueBlock.valueHexView);
  const reply = BasicOCSPResponse.fromBER(content);
  const signers = findSigners(reply, issuer, now);
  const checks = await Promise.all(signers.map((signer) => isSignedBy(reply, signer)));
  const answer = reply.tbsResponseData.responses.find(({ certID }) => certID.isEqual(wanted));
  if (!checks.includes(true) || !answer || !isCurrent(answer, now)) {
    return NO_ANSWER;
  }

  return toRevocation(answer);
}
