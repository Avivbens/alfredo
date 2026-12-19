import { rm } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { findFreePath, toSuffixedName } from '../../common/output-path.util';
import { checkPdfPassword } from '../../common/password.util';
import { toPdfLockSummary } from '../../common/pdf-lock-summary.util';
import { ENCRYPTED_SUFFIX } from '../../config/constants';
import type { PdfLockResult, PdfState } from '../../models/pdf-lock.model';
import { promptPassword } from '../passwords/password-prompt.service';
import { revealInFinder } from '../system/reveal.service';
import { readPdfState, writeEncryptedPdf } from './pdf.service';

const SEVERAL_TARGET = 'encrypted PDFs';

interface Candidate {
  path: string;
  state: PdfState;
}

async function toCandidate(path: string): Promise<Candidate> {
  const state = await readPdfState(path);

  return { path, state };
}

function toLeftOut({ path, state }: Candidate): PdfLockResult[] {
  switch (state) {
    case 'none': {
      return [{ kind: 'not-pdf', path }];
    }
    case 'encrypted': {
      return [{ kind: 'already-encrypted', path }];
    }
    case 'plain': {
      return [];
    }
  }
}

/** A copy that is not fully encrypted must not stay next to the source under an encrypted name, so it is removed */
async function encryptOne(path: string, password: string): Promise<PdfLockResult> {
  const encryptedName = toSuffixedName(path, ENCRYPTED_SUFFIX);
  const destination = await findFreePath(dirname(path), encryptedName);
  const written = await writeEncryptedPdf(path, destination, password);
  if (!written) {
    await rm(destination, { force: true });
    return { kind: 'failed', path };
  }

  return { kind: 'encrypted', path, destination };
}

/** One at a time: two selected PDFs can share a name, and each copy must see the names taken before it */
async function encryptAll(paths: string[], password: string): Promise<PdfLockResult[]> {
  const results: PdfLockResult[] = [];
  for (const path of paths) {
    const result = await encryptOne(path, password);
    results.push(result);
  }

  return results;
}

function toTarget(plainPaths: string[]): string {
  if (plainPaths.length !== 1) {
    return SEVERAL_TARGET;
  }

  const [path = ''] = plainPaths;
  return toSuffixedName(basename(path), ENCRYPTED_SUFFIX);
}

async function revealFirst(results: PdfLockResult[]): Promise<void> {
  const first = results.find((result) => result.kind === 'encrypted');
  if (first?.kind === 'encrypted') {
    await revealInFinder(first.destination);
  }
}

/** One password for the whole selection. Returns the notification line, or null when the user cancelled */
export async function encryptPdfs(paths: string[]): Promise<string | null> {
  const candidates = await Promise.all(paths.map(toCandidate));
  const leftOut = candidates.flatMap(toLeftOut);
  const plainPaths = candidates.filter(({ state }) => state === 'plain').map(({ path }) => path);
  if (plainPaths.length === 0) {
    return toPdfLockSummary(leftOut);
  }

  const target = toTarget(plainPaths);
  const choice = await promptPassword(plainPaths.length, target, { checkFormat: checkPdfPassword });
  if (choice.kind === 'cancelled') {
    return null;
  }

  const encrypted = await encryptAll(plainPaths, choice.password);
  await revealFirst(encrypted);

  return toPdfLockSummary([...encrypted, ...leftOut]);
}
