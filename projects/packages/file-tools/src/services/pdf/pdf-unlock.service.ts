import { rm } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { findFreePath, toSuffixedName } from '../../common/output-path.util';
import { DECRYPTED_SUFFIX } from '../../config/constants';
import { writeWithPasswords } from '../passwords/password-retry.service';
import type { DecryptReport } from '../passwords/password-retry.service';
import { revealInFinder } from '../system/reveal.service';
import { readPdfState, writeDecryptedPdf } from './pdf.service';

function toReport(line: string | null): DecryptReport {
  return { line, password: null };
}

export async function decryptPdf(pdfPath: string, knownPasswords: readonly string[]): Promise<DecryptReport> {
  const name = basename(pdfPath);
  const state = await readPdfState(pdfPath);
  if (state === 'none') {
    return toReport(`Skipped ${name} - not a PDF`);
  }

  if (state === 'plain') {
    return toReport(`${name} is not encrypted`);
  }

  const decryptedName = toSuffixedName(pdfPath, DECRYPTED_SUFFIX);
  const destination = await findFreePath(dirname(pdfPath), decryptedName);
  const end = await writeWithPasswords(name, knownPasswords, (password) =>
    writeDecryptedPdf(pdfPath, destination, password),
  );
  if (end.kind === 'cancelled') {
    return toReport(null);
  }

  if (end.kind === 'failed') {
    await rm(destination, { force: true });
    return toReport(`Couldn't decrypt ${name}`);
  }

  await revealInFinder(destination);
  return { line: `Decrypted ${name} → ${basename(destination)}`, password: end.password };
}
