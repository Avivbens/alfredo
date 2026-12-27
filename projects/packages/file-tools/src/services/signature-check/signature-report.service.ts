import { toCertificateInfo } from '../../common/certificate-info.util';
import type {
  CheckedSignature,
  PdfSignature,
  Revocation,
  SignatureReport,
  SignatureTime,
  TrustedTimestamp,
} from '../../models/signature.model';
import { readRevocation } from '../certificate/revocation.service';
import { isTrustedByMacos } from '../certificate/trust.service';
import { readSignatures } from './signature-check.service';

async function toConfirmedTime(timestamp: TrustedTimestamp | null): Promise<SignatureTime | null> {
  const [own] = timestamp?.certificates ?? [];
  if (!timestamp || !own) {
    return null;
  }

  const trusted = await isTrustedByMacos(timestamp.certificates, 'timestamping', timestamp.at);
  if (!trusted) {
    return null;
  }

  const { issuer } = toCertificateInfo(own);
  return { kind: 'confirmed', at: timestamp.at, authority: issuer };
}

function toClaimedTime(claimedAt: Date | null): SignatureTime {
  return claimedAt ? { kind: 'claimed', at: claimedAt } : { kind: 'unknown' };
}

async function toRevocation(certificates: Buffer[], trusted: boolean, checksRevocation: boolean): Promise<Revocation> {
  if (!checksRevocation) {
    return { kind: 'turned-off' };
  }

  if (!trusted) {
    return { kind: 'not-asked' };
  }

  return readRevocation(certificates);
}

/** Only a confirmed time may stand in for today, because a signer can set the claimed one to before the certificate expired */
async function toCheckedReport(signature: CheckedSignature, checksRevocation: boolean): Promise<SignatureReport> {
  const { content, signer, certificates, timestamp, claimedAt } = signature;
  const confirmed = await toConfirmedTime(timestamp);
  const trustedAt = confirmed?.kind === 'confirmed' ? confirmed.at : undefined;
  const trusted = await isTrustedByMacos(certificates, 'basic', trustedAt);
  const revocation = await toRevocation(certificates, trusted, checksRevocation);
  const time = confirmed ?? toClaimedTime(claimedAt);

  return { kind: 'checked', content, signer: signer.name, issuer: signer.issuer, trusted, revocation, time };
}

async function toReport(signature: PdfSignature, checksRevocation: boolean): Promise<SignatureReport> {
  if (signature.kind === 'checked') {
    return toCheckedReport(signature, checksRevocation);
  }

  return signature;
}

export async function readSignatureReports(bytes: Buffer, checksRevocation: boolean): Promise<SignatureReport[]> {
  const signatures = await readSignatures(bytes);

  return Promise.all(signatures.map((signature) => toReport(signature, checksRevocation)));
}
