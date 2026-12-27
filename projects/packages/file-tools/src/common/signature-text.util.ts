import { format } from 'date-fns';
import type { CheckedSignature, Revocation, SignatureReport, SignatureTime } from '../models/signature.model';

const CONTENT_TEXTS: Record<CheckedSignature['content'], string> = {
  unchanged: 'not changed since this signature',
  'added-to': 'content was added after this signature, such as another signature',
};

const MAX_NAME_LENGTH = 80;
/** Control, text-direction and line-separator characters */
const UNSAFE_CHARACTERS = /[\p{C}\p{Zl}\p{Zp}\s]+/gu;

/** The PDF supplies this text, so without the clean-up it could add lines that look like results of the check */
function toSafeText(text: string): string {
  const line = text.replace(UNSAFE_CHARACTERS, ' ').trim();
  if (line.length <= MAX_NAME_LENGTH) {
    return line;
  }

  return `${line.slice(0, MAX_NAME_LENGTH - 1)}…`;
}

function toMinuteText(date: Date): string {
  return format(date, 'yyyy-MM-dd HH:mm');
}

function toTimeText(time: SignatureTime): string {
  switch (time.kind) {
    case 'confirmed': {
      return `${toMinuteText(time.at)} - confirmed by ${toSafeText(time.authority)}`;
    }
    case 'claimed': {
      return `${toMinuteText(time.at)} - not confirmed, from the clock of the signer`;
    }
    case 'unknown': {
      return 'the file gives no time';
    }
  }
}

/** Only a confirmed time proves this, because a thief of the key can set the clock back */
function isSignedBefore(revokedAt: Date, time: SignatureTime): boolean {
  return time.kind === 'confirmed' && time.at < revokedAt;
}

function toRevocationText(revocation: Revocation, time: SignatureTime): string {
  switch (revocation.kind) {
    case 'not-revoked': {
      return 'not revoked by the issuer';
    }
    case 'revoked': {
      const revokedAt = toMinuteText(revocation.at);
      if (isSignedBefore(revocation.at, time)) {
        return `revoked on ${revokedAt}, after this signature`;
      }

      return `REVOKED by the issuer on ${revokedAt}`;
    }
    case 'no-answer': {
      return 'maybe revoked, the issuer gave no answer';
    }
    case 'not-asked': {
      return 'did not ask the issuer if it is revoked, because macOS does not trust it';
    }
    case 'turned-off': {
      return 'did not check if it is revoked, because the setting is off';
    }
  }
}

function isRevoked(report: SignatureReport): boolean {
  if (report.kind !== 'checked' || report.revocation.kind !== 'revoked') {
    return false;
  }

  return !isSignedBefore(report.revocation.at, report.time);
}

function hasNoAnswer(report: SignatureReport): boolean {
  return report.kind === 'checked' && report.revocation.kind === 'no-answer';
}

function toReportLines(report: SignatureReport): string[] {
  switch (report.kind) {
    case 'changed': {
      return ['', 'NOT VALID', 'The file or the signature changed after signing'];
    }
    case 'unsupported': {
      return ['', 'NOT CHECKED', `File Tools does not support this signature type: ${toSafeText(report.type)}`];
    }
    case 'checked': {
      const trustText = report.trusted ? 'trusted by macOS' : 'NOT trusted by macOS, so the name is not proven';

      return [
        '',
        toSafeText(report.signer),
        `File: ${CONTENT_TEXTS[report.content]}`,
        `Issuer: ${toSafeText(report.issuer)} - ${trustText}`,
        `Certificate: ${toRevocationText(report.revocation, report.time)}`,
        `Signed: ${toTimeText(report.time)}`,
      ];
    }
  }
}

function toCountNote(count: number, label: string): string[] {
  return count === 0 ? [] : [`${count} ${label}`];
}

function toProblemLines(reports: SignatureReport[]): string[] {
  const changedCount = reports.filter(({ kind }) => kind === 'changed').length;
  const uncheckedCount = reports.filter(({ kind }) => kind === 'unsupported').length;
  const revokedCount = reports.filter(isRevoked).length;
  const unansweredCount = reports.filter(hasNoAnswer).length;
  const notes = [
    ...toCountNote(changedCount, 'NOT VALID'),
    ...toCountNote(revokedCount, 'REVOKED'),
    ...toCountNote(uncheckedCount, 'not checked'),
    ...toCountNote(unansweredCount, 'maybe revoked'),
  ];

  return notes.length === 0 ? [] : [notes.join(', ')];
}

/** The problems come first, because a long dialog hides its end */
export function toSignatureText(fileName: string, reports: SignatureReport[]): string {
  if (reports.length === 0) {
    return `${fileName}\n\nNo digital signature found`;
  }

  const noun = reports.length === 1 ? 'signature' : 'signatures';
  const title = `${fileName} - ${reports.length} ${noun}`;
  const problems = toProblemLines(reports);
  const lines = reports.flatMap(toReportLines);

  return [title, ...problems, ...lines].join('\n');
}
