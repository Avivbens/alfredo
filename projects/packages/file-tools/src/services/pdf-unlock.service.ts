import { rm } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { findFreePath, toSuffixedName } from '../common/output-path.util';
import { DECRYPTED_SUFFIX } from '../config/constants';
import { promptOpenPassword } from './password-prompt.service';
import type { OpenIssue } from './password-prompt.service';
import { readPdfState, writeDecryptedPdf } from './pdf.service';
import { revealInFinder } from './reveal.service';

type DecryptEnd = 'written' | 'cancelled' | 'failed';

async function decryptWithPrompt(pdfPath: string, destination: string, issue: OpenIssue | null): Promise<DecryptEnd> {
  const password = await promptOpenPassword(basename(pdfPath), issue);
  if (password === null) {
    return 'cancelled';
  }

  const outcome = await writeDecryptedPdf(pdfPath, destination, password);
  if (outcome === 'wrong-password' || outcome === 'owner-needed') {
    return decryptWithPrompt(pdfPath, destination, outcome);
  }

  return outcome;
}

/** Returns the notification line for this PDF, or null when the user cancelled */
export async function decryptPdf(pdfPath: string): Promise<string | null> {
  const name = basename(pdfPath);
  const state = await readPdfState(pdfPath);
  if (state === 'none') {
    return `Skipped ${name} - not a PDF`;
  }

  if (state === 'plain') {
    return `${name} is not encrypted`;
  }

  const decryptedName = toSuffixedName(pdfPath, DECRYPTED_SUFFIX);
  const destination = await findFreePath(dirname(pdfPath), decryptedName);
  const end = await decryptWithPrompt(pdfPath, destination, null);
  if (end === 'cancelled') {
    return null;
  }

  if (end === 'failed') {
    await rm(destination, { force: true });
    return `Couldn't decrypt ${name}`;
  }

  await revealInFinder(destination);
  return `Decrypted ${name} → ${basename(destination)}`;
}
