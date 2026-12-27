import type { CertificateOutcome } from '../../models/signature.model';
import { openBundle, parseBundle } from './bundle.service';
import type { Bundle } from './bundle.service';
import { toIdentity } from './identity.service';

function readIdentity(bundle: Bundle): CertificateOutcome {
  try {
    const identity = toIdentity(bundle);
    return identity ? { kind: 'opened', identity } : { kind: 'unreadable' };
  } catch {
    return { kind: 'unreadable' };
  }
}

function readFileContent(file: Buffer, password: string): CertificateOutcome {
  const parsed = parseBundle(file);
  if (!parsed) {
    return { kind: 'unreadable' };
  }

  const opened = openBundle(parsed, password);
  switch (opened.kind) {
    case 'wrong-password': {
      return opened;
    }
    case 'failed': {
      return { kind: 'unreadable' };
    }
    case 'decrypted': {
      return readIdentity(opened.bundle);
    }
  }
}

/** Opens a `.p12` or `.pfx` file */
export function openCertificate(file: Buffer, password: string, now = new Date()): CertificateOutcome {
  const outcome = readFileContent(file, password);
  if (outcome.kind !== 'opened') {
    return outcome;
  }

  const { info } = outcome.identity;
  if (now > info.validTo) {
    return { kind: 'expired', info };
  }

  if (now < info.validFrom) {
    return { kind: 'not-yet-valid', info };
  }

  return outcome;
}
