import { basename } from 'node:path';
import type { CleanResult } from '../models/clean-result.model';
import { toItemsLabel } from './items-label.util';
import { toNamesNote } from './names-list.util';

function toPaths(results: CleanResult[], wanted: CleanResult['kind']): string[] {
  return results.filter(({ kind }) => kind === wanted).map(({ path }) => path);
}

export function toCleanSummary(folder: string, results: CleanResult[]): string {
  const cleanedCount = toPaths(results, 'cleaned').length;
  const skippedNote = toNamesNote('skipped', toPaths(results, 'skipped'));
  const failedNote = toNamesNote("couldn't clean", toPaths(results, 'failed'));
  const outcome =
    cleanedCount === 0 ? 'Nothing cleaned' : `Cleaned ${toItemsLabel(cleanedCount)} → ${basename(folder)}`;

  return [outcome, ...skippedNote, ...failedNote].join(' - ');
}
