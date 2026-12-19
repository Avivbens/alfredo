import { rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { findFreePath, toSuffixedName } from '../../common/output-path.util';
import { NEW_PASSWORD_SUFFIX } from '../../config/constants';
import type { ChangeResult, UnlockedFile } from '../../models/change-password.model';
import { writeChangedPdf } from '../pdf/pdf.service';
import { revealInFinder } from '../system/reveal.service';
import { writeChangedZip } from '../zip/zip-decrypt.service';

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

async function revealFirst(results: ChangeResult[]): Promise<void> {
  const first = results.find((result) => result.kind === 'changed');
  if (first?.kind === 'changed') {
    await revealInFinder(first.destination);
  }
}

/** One at a time: two selected files can share a name, and each copy must see the names taken before it */
export async function writeCopies(files: UnlockedFile[], newPassword: string): Promise<ChangeResult[]> {
  const results: ChangeResult[] = [];
  for (const file of files) {
    const result = await changeOne(file, newPassword);
    results.push(result);
  }

  await revealFirst(results);
  return results;
}
