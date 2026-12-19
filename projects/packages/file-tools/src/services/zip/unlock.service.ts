import { basename, dirname } from 'node:path';
import { findFreePath, toDecryptedName } from '../../common/output-path.util';
import { writeWithPasswords } from '../passwords/password-retry.service';
import type { DecryptReport, WriteAttempt } from '../passwords/password-retry.service';
import { revealInFinder } from '../system/reveal.service';
import { readZipState, writeDecryptedZip } from './zip-decrypt.service';

function toReport(line: string | null): DecryptReport {
  return { line, password: null };
}

async function writeZip(zipPath: string, destination: string, password: string): Promise<WriteAttempt> {
  const outcome = await writeDecryptedZip(zipPath, destination, password);

  return outcome === 'decrypted' ? 'written' : outcome;
}

export async function unlockZip(zipPath: string, knownPasswords: readonly string[]): Promise<DecryptReport> {
  const name = basename(zipPath);
  const state = await readZipState(zipPath);
  if (state === 'unreadable') {
    return toReport(`Couldn't open ${name} as a zip`);
  }

  if (state === 'plain') {
    return toReport(`${name} is not encrypted`);
  }

  const decryptedName = toDecryptedName(zipPath);
  const destination = await findFreePath(dirname(zipPath), decryptedName);
  const end = await writeWithPasswords(name, knownPasswords, (password) => writeZip(zipPath, destination, password));
  if (end.kind !== 'written') {
    return toReport(null);
  }

  await revealInFinder(destination);
  return { line: `Decrypted ${name} → ${basename(destination)}`, password: end.password };
}
