import { basename, dirname } from 'node:path';
import { findFreePath, toDecryptedName } from '../common/output-path.util';
import { promptOpenPassword } from './password-prompt.service';
import type { OpenIssue } from './password-prompt.service';
import { revealInFinder } from './reveal.service';
import { readZipState, writeDecryptedZip } from './zip-decrypt.service';

async function decryptWithPrompt(zipPath: string, destination: string, issue: OpenIssue | null): Promise<boolean> {
  const password = await promptOpenPassword(basename(zipPath), issue);
  if (password === null) {
    return false;
  }

  const outcome = await writeDecryptedZip(zipPath, destination, password);
  if (outcome === 'wrong-password') {
    return decryptWithPrompt(zipPath, destination, 'wrong-password');
  }

  return true;
}

/** Returns the notification line for this zip, or null when the user cancelled */
export async function unlockZip(zipPath: string): Promise<string | null> {
  const name = basename(zipPath);
  const state = await readZipState(zipPath);
  if (state === 'unreadable') {
    return `Couldn't open ${name} as a zip`;
  }

  if (state === 'plain') {
    return `${name} is not encrypted`;
  }

  const decryptedName = toDecryptedName(zipPath);
  const destination = await findFreePath(dirname(zipPath), decryptedName);
  const decrypted = await decryptWithPrompt(zipPath, destination, null);
  if (!decrypted) {
    return null;
  }

  await revealInFinder(destination);
  return `Decrypted ${name} → ${basename(destination)}`;
}
