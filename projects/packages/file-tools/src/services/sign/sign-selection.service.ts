import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { toDayText } from '../../common/day-text.util';
import { toSignSummary } from '../../common/sign-summary.util';
import type { SignResult, SigningIdentity } from '../../models/signature.model';
import { readPdfState } from '../pdf/pdf.service';
import { revealInFinder } from '../system/reveal.service';
import { signAll } from './signed-copies.service';
import { askCertificate, confirmSigner } from './signer-prompt.service';

const NO_CERTIFICATE = 'Select your signing certificate in the settings of the File Tools workflow first';

async function toLeftOut(path: string): Promise<SignResult | null> {
  const state = await readPdfState(path);
  switch (state) {
    case 'none': {
      return { kind: 'not-pdf', path };
    }
    case 'encrypted': {
      return { kind: 'encrypted', path };
    }
    case 'plain': {
      return null;
    }
  }
}

async function signWith(identity: SigningIdentity, paths: string[], leftOut: SignResult[]): Promise<string | null> {
  const confirmed = await confirmSigner(identity, paths.length);
  if (!confirmed) {
    return null;
  }

  const results = await signAll(paths, identity);
  const first = results.find((result) => result.kind === 'signed');
  if (first) {
    await revealInFinder(first.destination);
  }

  return toSignSummary([...results, ...leftOut]);
}

/** One certificate for the whole selection. Returns the notification line, or null when the user cancelled */
export async function signSelection(paths: string[], certificatePath: string): Promise<string | null> {
  if (certificatePath === '') {
    return NO_CERTIFICATE;
  }

  const checked = await Promise.all(paths.map(toLeftOut));
  const leftOut = checked.filter((result) => result !== null);
  const plainPaths = paths.filter((_path, index) => checked[index] === null);
  if (plainPaths.length === 0) {
    return toSignSummary(leftOut);
  }

  const file = await readFile(certificatePath);
  const name = basename(certificatePath);
  const outcome = await askCertificate(file, name, null);
  switch (outcome.kind) {
    case 'cancelled': {
      return null;
    }
    case 'unreadable': {
      return `Couldn't read ${name} - select a .p12 or .pfx file with its private key`;
    }
    case 'expired': {
      return `Your signing certificate expired on ${toDayText(outcome.info.validTo)}`;
    }
    case 'not-yet-valid': {
      return `Your signing certificate is valid only from ${toDayText(outcome.info.validFrom)}`;
    }
    case 'opened': {
      return signWith(outcome.identity, plainPaths, leftOut);
    }
  }
}
