import type { ChangeResult } from '../models/change-password.model';
import { toItemsLabel } from './items-label.util';
import { toNamesNote } from './names-list.util';

function toPaths(results: ChangeResult[], wanted: ChangeResult['kind']): string[] {
  return results.filter(({ kind }) => kind === wanted).map(({ path }) => path);
}

export function toChangePasswordSummary(results: ChangeResult[]): string {
  const changedCount = toPaths(results, 'changed').length;
  const outcome = changedCount === 0 ? 'Nothing changed' : `Changed the password of ${toItemsLabel(changedCount)}`;
  const plainNote = toNamesNote('not encrypted:', toPaths(results, 'not-encrypted'));
  const unsupportedNote = toNamesNote('not a zip or PDF:', toPaths(results, 'unsupported'));
  const failedNote = toNamesNote("couldn't change", toPaths(results, 'failed'));

  return [outcome, ...plainNote, ...unsupportedNote, ...failedNote].join(' - ');
}
