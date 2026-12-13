import { basename } from 'node:path';
import { toItemsLabel } from './items-label.util';

export function toQuarantineSummary(clearedCount: number, failedPaths: string[]): string {
  const failedNames = failedPaths.map((path) => basename(path)).join(', ');
  if (clearedCount === 0) {
    return `Couldn't remove quarantine from ${failedNames}`;
  }

  const summary = `Removed quarantine from ${toItemsLabel(clearedCount)}`;
  if (failedPaths.length === 0) {
    return summary;
  }

  return `${summary} - couldn't change ${failedNames}`;
}
