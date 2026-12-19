import { basename } from 'node:path';
import type { ChangeResult, LockedFile, UnlockOutcome, UnlockedFile } from '../../models/change-password.model';
import { rememberPassword, writeWithPasswords } from '../passwords/password-retry.service';
import type { WriteAttempt } from '../passwords/password-retry.service';
import { verifyPdfPassword } from '../pdf/pdf.service';
import { verifyZipPassword } from '../zip/zip-decrypt.service';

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

export async function unlockAll(files: LockedFile[]): Promise<UnlockOutcome> {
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
