import type { PdfLockResult } from '../models/pdf-lock.model';
import { toItemsLabel } from './items-label.util';
import { toNamesNote } from './names-list.util';

function toPaths(results: PdfLockResult[], wanted: PdfLockResult['kind']): string[] {
  return results.filter(({ kind }) => kind === wanted).map(({ path }) => path);
}

export function toPdfLockSummary(results: PdfLockResult[]): string {
  const encryptedCount = toPaths(results, 'encrypted').length;
  const outcome = encryptedCount === 0 ? 'Nothing encrypted' : `Encrypted ${toItemsLabel(encryptedCount)}`;
  const notPdfNote = toNamesNote('not a PDF:', toPaths(results, 'not-pdf'));
  const lockedNote = toNamesNote('already encrypted:', toPaths(results, 'already-encrypted'));
  const failedNote = toNamesNote("couldn't encrypt", toPaths(results, 'failed'));

  return [outcome, ...notPdfNote, ...lockedNote, ...failedNote].join(' - ');
}
