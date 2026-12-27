import { X509Certificate } from 'node:crypto';
import type { CertificateInfo } from '../models/signature.model';

const UNKNOWN_NAME = 'Unknown';
/** Node.js escapes these with a backslash. Escaped control characters stay escaped, so a name cannot add lines to the dialog */
const ESCAPED_PUNCTUATION = /\\([,+"\\<>;=# ])/g;

function findSubjectField(distinguishedName: string, field: string): string | undefined {
  const line = distinguishedName.split('\n').find((part) => part.startsWith(`${field}=`));

  return line?.slice(field.length + 1).replace(ESCAPED_PUNCTUATION, '$1');
}

function findEmail(alternativeNames: string | undefined): string | undefined {
  const entry = alternativeNames?.split(', ').find((part) => part.startsWith('email:'));

  return entry?.slice('email:'.length);
}

function toSignerName({ subject, subjectAltName }: X509Certificate): string {
  const commonName = findSubjectField(subject, 'CN');
  const email = findEmail(subjectAltName) ?? findSubjectField(subject, 'emailAddress');
  if (commonName && email && !commonName.includes('@')) {
    return `${commonName} <${email}>`;
  }

  return email ?? commonName ?? findSubjectField(subject, 'O') ?? UNKNOWN_NAME;
}

export function toCertificateInfo(der: Buffer): CertificateInfo {
  const certificate = new X509Certificate(der);
  const issuer = findSubjectField(certificate.issuer, 'O') ?? findSubjectField(certificate.issuer, 'CN');

  return {
    name: toSignerName(certificate),
    issuer: issuer ?? UNKNOWN_NAME,
    validFrom: new Date(certificate.validFrom),
    validTo: new Date(certificate.validTo),
  };
}
