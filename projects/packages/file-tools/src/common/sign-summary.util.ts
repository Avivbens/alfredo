import type { SignResult } from '../models/signature.model';
import { toItemsLabel } from './items-label.util';
import { toNamesNote } from './names-list.util';

function toPaths(results: SignResult[], wanted: SignResult['kind']): string[] {
  return results.filter(({ kind }) => kind === wanted).map(({ path }) => path);
}

export function toSignSummary(results: SignResult[]): string {
  const signedCount = toPaths(results, 'signed').length;
  const outcome = signedCount === 0 ? 'Nothing signed' : `Signed ${toItemsLabel(signedCount)}`;
  const unconfirmed = results.filter((result) => result.kind === 'signed' && !result.timestamped);
  const unconfirmedPaths = unconfirmed.map(({ path }) => path);
  const timeNote = toNamesNote('time not confirmed:', unconfirmedPaths);
  const notPdfNote = toNamesNote('not a PDF:', toPaths(results, 'not-pdf'));
  const encryptedNote = toNamesNote('decrypt first:', toPaths(results, 'encrypted'));
  const lockedNote = toNamesNote('allows no changes:', toPaths(results, 'locked'));
  const failedNote = toNamesNote("couldn't sign", toPaths(results, 'failed'));

  return [outcome, ...timeNote, ...notPdfNote, ...encryptedNote, ...lockedNote, ...failedNote].join(' - ');
}
