import { rm } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { toChangePasswordSummary } from '../common/change-password-summary.util';
import { findFreePath, toSuffixedName } from '../common/output-path.util';
import { checkPdfPassword } from '../common/password.util';
import { NEW_PASSWORD_SUFFIX } from '../config/constants';
import type { ChangeResult, LockedFormat } from '../models/change-password.model';
import { promptPassword } from './password-prompt.service';
import type { PromptPasswordOptions } from './password-prompt.service';
import { rememberPassword, writeWithPasswords } from './password-retry.service';
import type { WriteAttempt } from './password-retry.service';
import { readPdfState, verifyPdfPassword, writeChangedPdf } from './pdf.service';
import { revealInFinder } from './reveal.service';
import { readZipState, verifyZipPassword, writeChangedZip } from './zip-decrypt.service';

const SEVERAL_TARGET = 'copies with the new password';

interface LockedFile {
  path: string;
  format: LockedFormat;
}

interface UnlockedFile extends LockedFile {
  oldPassword: string;
}

type LockedEntry = { kind: 'locked' } & LockedFile;
type SortedFile = LockedEntry | ChangeResult;

interface UnlockOutcome {
  unlocked: UnlockedFile[];
  failed: ChangeResult[];
}

function isLocked(file: SortedFile): file is LockedEntry {
  return file.kind === 'locked';
}

function isLeftOut(file: SortedFile): file is ChangeResult {
  return file.kind !== 'locked';
}

async function sortPdf(path: string): Promise<SortedFile> {
  const state = await readPdfState(path);
  switch (state) {
    case 'encrypted': {
      return { kind: 'locked', path, format: 'pdf' };
    }
    case 'plain': {
      return { kind: 'not-encrypted', path };
    }
    case 'none': {
      return { kind: 'unsupported', path };
    }
  }
}

/** The zip check runs in-process, so it goes first: the PDF check starts osascript */
async function sortFile(path: string): Promise<SortedFile> {
  const state = await readZipState(path);
  switch (state) {
    case 'encrypted': {
      return { kind: 'locked', path, format: 'zip' };
    }
    case 'plain': {
      return { kind: 'not-encrypted', path };
    }
    case 'unreadable': {
      return sortPdf(path);
    }
  }
}

/** `writeWithPasswords` stops on `written`, so a password that unlocks the file reports as one */
async function checkZip(path: string, password: string): Promise<WriteAttempt> {
  const valid = await verifyZipPassword(path, password);

  return valid ? 'written' : 'wrong-password';
}

async function checkPdf(path: string, password: string): Promise<WriteAttempt> {
  const check = await verifyPdfPassword(path, password);

  return check === 'valid' ? 'written' : check;
}

async function checkOldPassword({ path, format }: LockedFile, password: string): Promise<WriteAttempt> {
  switch (format) {
    case 'zip': {
      return checkZip(path, password);
    }
    case 'pdf': {
      return checkPdf(path, password);
    }
  }
}

async function unlockAll(files: LockedFile[]): Promise<UnlockOutcome> {
  const knownPasswords: string[] = [];
  const unlocked: UnlockedFile[] = [];
  const failed: ChangeResult[] = [];
  for (const file of files) {
    const name = basename(file.path);
    const end = await writeWithPasswords(
      name,
      knownPasswords,
      (password) => checkOldPassword(file, password),
      'change',
    );
    if (end.kind === 'failed') {
      failed.push({ kind: 'failed', path: file.path });
      continue;
    }

    if (end.kind === 'cancelled') {
      continue;
    }

    unlocked.push({ path: file.path, format: file.format, oldPassword: end.password });
    rememberPassword(knownPasswords, end.password);
  }

  return { unlocked, failed };
}

/** Every copy gets the same new password, so one PDF in the selection sets the limits for all */
function toPromptOptions(files: UnlockedFile[]): PromptPasswordOptions {
  const hasPdf = files.some(({ format }) => format === 'pdf');
  const checkFormat = hasPdf ? checkPdfPassword : undefined;

  return { purpose: 'change', checkFormat };
}

function toTarget(files: UnlockedFile[]): string {
  const [first] = files;
  if (files.length !== 1 || !first) {
    return SEVERAL_TARGET;
  }

  return toSuffixedName(basename(first.path), NEW_PASSWORD_SUFFIX);
}

async function writeCopy(file: UnlockedFile, destination: string, newPassword: string): Promise<boolean> {
  switch (file.format) {
    case 'zip': {
      await writeChangedZip(file.path, destination, file.oldPassword, newPassword);
      return true;
    }
    case 'pdf': {
      return writeChangedPdf(file.path, destination, file.oldPassword, newPassword);
    }
  }
}

/** A copy without the new password must not stay next to the source under the new name, so it is removed */
async function changeOne(file: UnlockedFile, newPassword: string): Promise<ChangeResult> {
  const name = toSuffixedName(file.path, NEW_PASSWORD_SUFFIX);
  const destination = await findFreePath(dirname(file.path), name);
  const written = await writeCopy(file, destination, newPassword);
  if (!written) {
    await rm(destination, { force: true });
    return { kind: 'failed', path: file.path };
  }

  return { kind: 'changed', path: file.path, destination };
}

/** One at a time: two selected files can share a name, and each copy must see the names taken before it */
async function changeAll(files: UnlockedFile[], newPassword: string): Promise<ChangeResult[]> {
  const results: ChangeResult[] = [];
  for (const file of files) {
    const result = await changeOne(file, newPassword);
    results.push(result);
  }

  return results;
}

async function revealFirst(results: ChangeResult[]): Promise<void> {
  const first = results.find((result) => result.kind === 'changed');
  if (first?.kind === 'changed') {
    await revealInFinder(first.destination);
  }
}

/**
 * The current password of each file comes first, so a selection that no password opens never asks for a new one.
 * Returns the notification line, or null when the user cancelled.
 */
export async function changePasswords(paths: string[]): Promise<string | null> {
  const sorted = await Promise.all(paths.map(sortFile));
  const locked = sorted.filter(isLocked);
  const leftOut = sorted.filter(isLeftOut);
  const { unlocked, failed } = await unlockAll(locked);
  const notChanged = [...failed, ...leftOut];
  if (unlocked.length === 0 && notChanged.length === 0) {
    return null;
  }

  if (unlocked.length === 0) {
    return toChangePasswordSummary(notChanged);
  }

  const target = toTarget(unlocked);
  const options = toPromptOptions(unlocked);
  const choice = await promptPassword(unlocked.length, target, options);
  if (choice.kind === 'cancelled') {
    return null;
  }

  const changed = await changeAll(unlocked, choice.password);
  await revealFirst(changed);

  return toChangePasswordSummary([...changed, ...notChanged]);
}
